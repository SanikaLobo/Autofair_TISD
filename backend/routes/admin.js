const express = require('express');
const router = express.Router();
const { protect, restrictTo } = require('../middleware/auth');
const {
  getAllComplaints, updateComplaintStatus, getAnalytics,
} = require('../controllers/complaintController');
const { getAllSOS, updateSOSStatus } = require('../controllers/sosController');
const { getAllUsers } = require('../controllers/userController');
const { offenders } = require('../controllers/insightsController');
const wrap = require('../utils/wrap');

const adminGuard = [protect, restrictTo('admin')];

// Dashboard data
router.get('/analytics', ...adminGuard, getAnalytics);

// Complaints management
router.get('/complaints', ...adminGuard, getAllComplaints);
router.patch('/complaints/:id/status', ...adminGuard, updateComplaintStatus);

// SOS management
router.get('/sos', ...adminGuard, getAllSOS);
router.patch('/sos/:id/status', ...adminGuard, updateSOSStatus);

// Users
router.get('/users', ...adminGuard, getAllUsers);

// Autos with repeated complaints (JSON, or ?format=csv)
router.get('/offenders', ...adminGuard, wrap(offenders));

// Map data - aggregate all active incidents with locations
router.get('/map-data', ...adminGuard, async (req, res) => {
  try {
    const Complaint = require('../models/Complaint');
    const SosAlert = require('../models/SosAlert');

    const [complaints, sosAlerts] = await Promise.all([
      Complaint.find({
        'location.lat': { $exists: true, $ne: null },
        status: { $nin: ['cleared'] },
        createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
      }).select('type verdict status priority location createdAt autoPlate').limit(200),
      SosAlert.find({
        'location.lat': { $exists: true, $ne: null },
        status: { $ne: 'resolved' },
      }).populate('userId', 'name phone').select('userId location batteryPercent priority status reason createdAt').limit(100),
    ]);

    const mapPoints = [
      ...complaints.map(c => ({
        id: c._id,
        type: c.type,
        lat: c.location.lat,
        lng: c.location.lng,
        verdict: c.verdict,
        status: c.status,
        priority: c.priority,
        createdAt: c.createdAt,
        markerType: c.type === 'fare' ? 'fare' : 'misconduct',
      })),
      ...sosAlerts.map(s => ({
        id: s._id,
        type: 'sos',
        lat: s.location.lat,
        lng: s.location.lng,
        batteryPercent: s.batteryPercent,
        priority: s.priority,
        status: s.status,
        userName: s.userId?.name,
        userPhone: s.userId?.phone,
        reason: s.reason,
        createdAt: s.createdAt,
        markerType: 'sos',
      })),
    ];

    return res.status(200).json({ success: true, data: { mapPoints } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch map data.' });
  }
});

module.exports = router;
