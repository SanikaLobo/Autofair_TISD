const DriverReview = require('../models/DriverReview');
const Complaint = require('../models/Complaint');
const { normalizePlate, isPlate, badgeFor } = require('../utils/plate');

const DAY = 24 * 60 * 60 * 1000;

const plateParam = (req, res) => {
  const plate = normalizePlate(req.params.plate || req.body.plate);
  if (!isPlate(plate)) {
    res.status(400).json({ success: false, message: 'That does not look like a number plate.', code: 'BAD_PLATE' });
    return null;
  }
  return plate;
};

// @desc    Everything known about an auto before you get in: rating, reviews, complaints, badge
// @route   GET /api/plates/:plate
const getPlate = async (req, res) => {
  const plate = plateParam(req, res);
  if (!plate) return;

  const [reviews, stats, complaints] = await Promise.all([
    DriverReview.find({ plate }).sort({ updatedAt: -1 }).limit(20).populate('userId', 'name').lean(),
    DriverReview.aggregate([{ $match: { plate } }, { $group: { _id: null, avg: { $avg: '$stars' }, count: { $sum: 1 } } }]),
    Complaint.find({ autoPlate: plate }).select('type categories createdAt verdict').sort({ createdAt: -1 }).lean(),
  ]);

  const avg = stats[0] ? Math.round(stats[0].avg * 10) / 10 : null;
  const count = stats[0]?.count || 0;
  const recentComplaints = complaints.filter((c) => Date.now() - new Date(c.createdAt) < 90 * DAY).length;
  const byCategory = {};
  for (const c of complaints) for (const cat of c.categories || []) byCategory[cat] = (byCategory[cat] || 0) + 1;

  return res.json({
    success: true,
    data: {
      plate,
      rating: avg,
      reviewCount: count,
      complaintCount: complaints.length,
      recentComplaints,
      refusals: byCategory.refusal_to_go || 0,
      byCategory,
      badge: badgeFor({ avg, reviews: count, recentComplaints }),
      reviews: reviews.map((r) => ({
        _id: r._id,
        stars: r.stars,
        tags: r.tags,
        comment: r.comment,
        commentEn: r.commentEn,
        commentLang: r.commentLang,
        by: (r.userId?.name || 'Passenger').split(' ')[0], // first name only
        date: r.updatedAt,
      })),
    },
  });
};

// @desc    Rate a ride (one review per passenger per plate; rating again replaces it)
// @route   POST /api/plates/:plate/reviews
const reviewPlate = async (req, res) => {
  const plate = plateParam(req, res);
  if (!plate) return;
  const { stars, tags, comment, commentLang, commentEn } = req.body;
  const review = await DriverReview.findOneAndUpdate(
    { plate, userId: req.user._id },
    { stars, tags, comment, commentLang, commentEn },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  return res.status(201).json({ success: true, data: { review } });
};

// @desc    One tap: "this driver refused to go". Plate and location are optional.
// @route   POST /api/plates/refusal
const reportRefusal = async (req, res) => {
  const plate = req.body.plate ? normalizePlate(req.body.plate) : undefined;
  if (plate && !isPlate(plate)) {
    return res.status(400).json({ success: false, message: 'That does not look like a number plate.', code: 'BAD_PLATE' });
  }
  const complaint = await Complaint.create({
    userId: req.user._id,
    type: 'misconduct',
    categories: ['refusal_to_go'],
    description: req.body.note || 'Driver refused to go.',
    autoPlate: plate,
    location: req.body.location,
    priority: 'low',
  });
  req.app.get('io')?.to('admins').emit('new_complaint', {
    _id: complaint._id, type: complaint.type, priority: complaint.priority, status: complaint.status, createdAt: complaint.createdAt,
  });
  return res.status(201).json({ success: true, data: { complaint } });
};

module.exports = { getPlate, reviewPlate, reportRefusal };
