const Complaint = require('../models/Complaint');
const SosAlert = require('../models/SosAlert');
const DriverReview = require('../models/DriverReview');

const DAY = 24 * 60 * 60 * 1000;
const CELL = 0.005; // about 500 m: small enough to show a street corner, big enough to keep reporters anonymous

const cellOf = (lat, lng) => [Math.round(lat / CELL) * CELL, Math.round(lng / CELL) * CELL].map((v) => +v.toFixed(4));

// @desc    Where and when passengers get overcharged or refused (last 90 days), in ~500 m cells
// @route   GET /api/insights/heatmap
// @access  Protected (passengers and admins)
const heatmap = async (req, res) => {
  const since = new Date(Date.now() - 90 * DAY);
  const located = { 'location.lat': { $ne: null }, createdAt: { $gte: since } };
  const [complaints, sos] = await Promise.all([
    Complaint.find(located).select('categories verdict location createdAt').lean(),
    SosAlert.find(located).select('location createdAt').lean(),
  ]);

  const cells = new Map();
  const hours = Array(24).fill(0);
  const add = (loc, at, kind) => {
    const [lat, lng] = cellOf(loc.lat, loc.lng);
    const key = `${lat},${lng}`;
    const c = cells.get(key) || { lat, lng, overcharge: 0, refusal: 0, sos: 0, other: 0 };
    c[kind] += 1;
    cells.set(key, c);
    hours[new Date(at).getHours()] += 1; // server time; the deployment runs in IST
  };
  for (const c of complaints) {
    const kind = c.categories?.includes('refusal_to_go') ? 'refusal'
      : c.categories?.includes('overcharging') || ['suspicious', 'likely_overcharged'].includes(c.verdict) ? 'overcharge' : 'other';
    add(c.location, c.createdAt, kind);
  }
  for (const s of sos) add(s.location, s.createdAt, 'sos');

  const list = [...cells.values()].map((c) => ({ ...c, total: c.overcharge + c.refusal + c.sos + c.other }))
    .sort((a, b) => b.total - a.total);
  return res.json({ success: true, data: { cells: list, hours, since } });
};

// @desc    Autos with 3+ complaints in 90 days, worst first
// @route   GET /api/admin/offenders   (?format=csv for a spreadsheet)
// @access  Admin
const offenders = async (req, res) => {
  const since = new Date(Date.now() - 90 * DAY);
  const rows = await Complaint.aggregate([
    { $match: { autoPlate: { $nin: [null, ''] }, createdAt: { $gte: since } } },
    { $group: {
      _id: '$autoPlate',
      complaints: { $sum: 1 },
      refusals: { $sum: { $cond: [{ $in: ['refusal_to_go', { $ifNull: ['$categories', []] }] }, 1, 0] } },
      overcharging: { $sum: { $cond: [{ $in: ['$verdict', ['suspicious', 'likely_overcharged']] }, 1, 0] } },
      last: { $max: '$createdAt' },
    } },
    { $match: { complaints: { $gte: 3 } } },
    { $sort: { complaints: -1 } },
    { $limit: 500 },
  ]);
  const ratings = await DriverReview.aggregate([
    { $match: { plate: { $in: rows.map((r) => r._id) } } },
    { $group: { _id: '$plate', avg: { $avg: '$stars' }, count: { $sum: 1 } } },
  ]);
  const rating = Object.fromEntries(ratings.map((r) => [r._id, r]));
  const data = rows.map((r) => ({
    plate: r._id, complaints: r.complaints, refusals: r.refusals, overcharging: r.overcharging, last: r.last,
    rating: rating[r._id] ? Math.round(rating[r._id].avg * 10) / 10 : null, reviews: rating[r._id]?.count || 0,
  }));

  if (req.query.format === 'csv') {
    const head = 'plate,complaints,refusals,overcharging,rating,reviews,last_complaint';
    const lines = data.map((d) => [d.plate, d.complaints, d.refusals, d.overcharging, d.rating ?? '', d.reviews, d.last.toISOString()].join(','));
    res.set('Content-Disposition', 'attachment; filename="repeat-offenders.csv"');
    return res.type('text/csv').send([head, ...lines].join('\n'));
  }
  return res.json({ success: true, data: { offenders: data } });
};

module.exports = { heatmap, offenders, cellOf };
