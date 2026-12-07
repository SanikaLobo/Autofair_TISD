const Complaint = require('../models/Complaint');
const SosAlert = require('../models/SosAlert');
const RideHistory = require('../models/RideHistory');
const { StatusLog } = require('../models/Logs');
const { getVerdict } = require('../utils/fare');

// The form uses camelCase category ids; the database stores snake_case.
const CATEGORY_MAP = {
  rudeBehavior: 'rude_behavior',
  verbalAbuse: 'verbal_abuse',
  refusalToGo: 'refusal_to_go',
  unsafeDriving: 'unsafe_driving',
  routeManipulation: 'route_manipulation',
  physicalThreat: 'physical_threat',
  badAttitude: 'bad_attitude',
  overcharging: 'overcharging',
  harassment: 'harassment',
  other: 'other',
};
const SAFETY_CATEGORIES = ['physical_threat', 'harassment', 'unsafe_driving'];

// Priority is decided here, never trusted from the client.
const decidePriority = (verdict, categories) => {
  if (categories.some((c) => SAFETY_CATEGORIES.includes(c))) return 'high';
  if (verdict === 'likely_overcharged') return 'high';
  if (verdict === 'suspicious') return 'normal';
  return 'low';
};

// @desc    Create a new complaint
// @route   POST /api/complaints   (multipart: meterImage, images[], fields validated by schemas.complaint)
// @access  Protected
const createComplaint = async (req, res) => {
  try {
    const {
      type, description, descriptionEn, autoPlate, location, route,
      expectedFare, actualFare, waitingMinutes, ocrValue, ocrConfidence, isManuallyVerified,
    } = req.body;

    const categories = (req.body.categories || [])
      .map((c) => CATEGORY_MAP[c] || c)
      .filter((c) => Object.values(CATEGORY_MAP).includes(c));

    // Fare figures are recomputed on the server from the two fares the passenger confirmed
    const fare = expectedFare && actualFare ? getVerdict(expectedFare, actualFare) : null;

    const complaint = await Complaint.create({
      userId: req.user._id,
      type,
      categories,
      description,
      descriptionEn,
      meterImage: req.processedFile,
      images: req.processedFiles || [],
      ocrValue,
      ocrConfidence,
      isManuallyVerified,
      expectedFare: fare?.expectedFare,
      actualFare: fare?.actualFare,
      difference: fare?.difference,
      differencePercent: fare?.differencePercent,
      verdict: fare?.verdict ?? null,
      waitingMinutes,
      location,
      route,
      autoPlate,
      status: 'pending',
      priority: decidePriority(fare?.verdict, categories),
    });

    await RideHistory.create({
      userId: req.user._id,
      complaintId: complaint._id,
      verdict: complaint.verdict,
      route: route ? { pickup: route.pickup, dropoff: route.dropoff } : undefined,
      totalFare: actualFare,
      meterReading: ocrValue ?? actualFare,
    });

    // Real-time notification for admins
    const io = req.app.get('io');
    if (io) {
      io.to('admins').emit('new_complaint', {
        _id: complaint._id,
        type: complaint.type,
        verdict: complaint.verdict,
        priority: complaint.priority,
        status: complaint.status,
        createdAt: complaint.createdAt,
        userId: complaint.userId,
      });
    }

    return res.status(201).json({ success: true, message: 'Complaint submitted successfully.', data: { complaint } });
  } catch (error) {
    console.error('Create complaint error:', error);
    return res.status(500).json({ success: false, message: 'Failed to submit complaint.', code: 'SERVER_ERROR' });
  }
};

// @desc    Get user's complaints
// @route   GET /api/complaints/my
// @access  Protected
const getMyComplaints = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const complaints = await Complaint.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Complaint.countDocuments({ userId: req.user._id });

    return res.status(200).json({
      success: true,
      data: {
        complaints,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch complaints.' });
  }
};

// @desc    Get single complaint
// @route   GET /api/complaints/:id
// @access  Protected
const getComplaint = async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id).populate('userId', 'name email phone');
    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found.' });
    }
    if (complaint.userId._id.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    return res.status(200).json({ success: true, data: { complaint } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch complaint.' });
  }
};

// @desc    Admin: Get all complaints
// @route   GET /api/admin/complaints
// @access  Admin
const getAllComplaints = async (req, res) => {
  try {
    const {
      type, status, priority, verdict, page = 1, limit = 20,
      search, dateFrom, dateTo,
    } = req.query;

    const filter = {};
    if (type) filter.type = type;
    if (status) filter.status = String(status).includes(',') ? { $in: String(status).split(',') } : status;
    if (priority) filter.priority = priority;
    if (verdict) filter.verdict = verdict;
    if (dateFrom || dateTo) {
      filter.createdAt = {};
      if (dateFrom) filter.createdAt.$gte = new Date(dateFrom);
      if (dateTo) filter.createdAt.$lte = new Date(dateTo);
    }
    if (search) {
      filter.$or = [
        { description: { $regex: search, $options: 'i' } },
        { autoPlate: { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [complaints, total] = await Promise.all([
      Complaint.find(filter)
        .populate('userId', 'name email phone')
        .sort({ priorityRank: -1, createdAt: -1 }) // most urgent first
        .skip(skip)
        .limit(parseInt(limit)),
      Complaint.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        complaints,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch complaints.' });
  }
};

// @desc    Admin: Update complaint status
// @route   PATCH /api/admin/complaints/:id/status
// @access  Admin
const updateComplaintStatus = async (req, res) => {
  try {
    const { status, adminNotes } = req.body;
    const validStatuses = ['pending', 'in_progress', 'resolved', 'cleared'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status.' });
    }

    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found.' });
    }

    const fromStatus = complaint.status;
    complaint.status = status;
    if (adminNotes) complaint.adminNotes = adminNotes;
    if (status === 'resolved' || status === 'cleared') {
      complaint.resolvedAt = new Date();
    }
    if (!complaint.assignedAdmin) {
      complaint.assignedAdmin = req.user._id;
    }
    await complaint.save();

    await StatusLog.create({
      complaintId: complaint._id,
      targetType: 'complaint',
      changedBy: req.user._id,
      fromStatus,
      toStatus: status,
      notes: adminNotes,
    });

    const io = req.app.get('io');
    if (io) {
      io.to('admins').emit('complaint_updated', { _id: complaint._id, status });
    }

    return res.status(200).json({
      success: true,
      message: 'Status updated successfully.',
      data: { complaint },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update status.' });
  }
};

// @desc    Admin: Analytics
// @route   GET /api/admin/analytics
// @access  Admin
const getAnalytics = async (req, res) => {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [
      totalComplaints,
      totalSOS,
      pendingComplaints,
      resolvedComplaints,
      typeBreakdown,
      verdictBreakdown,
      dailyTrend,
    ] = await Promise.all([
      Complaint.countDocuments(),
      SosAlert.countDocuments(),
      Complaint.countDocuments({ status: 'pending' }),
      Complaint.countDocuments({ status: { $in: ['resolved', 'cleared'] } }),
      Complaint.aggregate([
        { $group: { _id: '$type', count: { $sum: 1 } } },
      ]),
      Complaint.aggregate([
        { $match: { verdict: { $ne: null } } },
        { $group: { _id: '$verdict', count: { $sum: 1 } } },
      ]),
      Complaint.aggregate([
        { $match: { createdAt: { $gte: thirtyDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    // What the RTO needs to act on: which problems, where, when, how much, how fast help reached
    const [categoryBreakdown, topAreas, hourly, overcharge, sosTimes] = await Promise.all([
      Complaint.aggregate([{ $unwind: '$categories' }, { $group: { _id: '$categories', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      Complaint.aggregate([{ $match: { 'location.address': { $nin: [null, ''] } } }, { $group: { _id: '$location.address', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 6 }]),
      Complaint.aggregate([{ $group: { _id: { $hour: { date: '$createdAt', timezone: 'Asia/Kolkata' } }, count: { $sum: 1 } } }]),
      Complaint.aggregate([{ $match: { actualFare: { $gt: 0 }, expectedFare: { $gt: 0 } } },
        { $group: { _id: null, n: { $sum: 1 }, extra: { $avg: { $subtract: ['$actualFare', '$expectedFare'] } }, pct: { $avg: { $divide: [{ $subtract: ['$actualFare', '$expectedFare'] }, '$expectedFare'] } } } }]),
      SosAlert.find({ resolvedAt: { $ne: null } }).select('createdAt resolvedAt').lean(),
    ]);
    const hours = Array(24).fill(0);
    hourly.forEach((h) => { hours[h._id] = h.count; });
    const sosMinutes = sosTimes.length
      ? Math.round(sosTimes.reduce((a, s) => a + (new Date(s.resolvedAt) - new Date(s.createdAt)), 0) / sosTimes.length / 60000)
      : null;

    return res.status(200).json({
      success: true,
      data: {
        overview: {
          totalComplaints,
          totalSOS,
          pendingComplaints,
          resolvedComplaints,
          avgOvercharge: overcharge[0] ? Math.round(overcharge[0].extra) : null,
          avgOverchargePct: overcharge[0] ? Math.round(overcharge[0].pct * 100) : null,
          sosMinutes,
        },
        typeBreakdown,
        verdictBreakdown,
        dailyTrend,
        categoryBreakdown,
        topAreas,
        hours,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch analytics.' });
  }
};

module.exports = {
  createComplaint,
  getMyComplaints,
  getComplaint,
  getAllComplaints,
  updateComplaintStatus,
  getAnalytics,
};
