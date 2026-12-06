const SosAlert = require('../models/SosAlert');
const { StatusLog } = require('../models/Logs');

// @desc    Create SOS alert
// @route   POST /api/sos
// @access  Protected
const createSOS = async (req, res) => {
  try {
    const { location, batteryPercent, reason, reasonText, clientId } = req.body;

    // A queued SOS retried after the network came back: return the one already stored
    if (clientId) {
      const existing = await SosAlert.findOne({ clientId, userId: req.user._id });
      if (existing) {
        return res.status(200).json({ success: true, message: 'SOS alert already received.', data: { sos: existing } });
      }
    }

    const sos = await SosAlert.create({
      userId: req.user._id,
      location,
      batteryPercent,
      reason: reason || null,
      reasonText,
      clientId,
    });

    // Emit high-priority socket event
    const io = req.app.get('io');
    if (io) {
      io.to('admins').emit('new_sos', {
        _id: sos._id,
        userId: sos.userId,
        location: sos.location,
        batteryPercent: sos.batteryPercent,
        priority: sos.priority,
        reason: sos.reason,
        createdAt: sos.createdAt,
        userName: req.user.name,
        userPhone: req.user.phone,
      });
    }

    return res.status(201).json({
      success: true,
      message: 'SOS alert sent successfully.',
      data: { sos },
    });
  } catch (error) {
    console.error('SOS error:', error);
    return res.status(500).json({ success: false, message: 'Failed to send SOS alert.' });
  }
};

// @desc    Get user's SOS history
// @route   GET /api/sos/my
// @access  Protected
const getMySOS = async (req, res) => {
  try {
    const alerts = await SosAlert.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(20);

    return res.status(200).json({ success: true, data: { alerts } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch SOS alerts.' });
  }
};

// @desc    Admin: Get all SOS alerts
// @route   GET /api/admin/sos
// @access  Admin
const getAllSOS = async (req, res) => {
  try {
    const { status, priority, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (priority) filter.priority = priority;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [alerts, total] = await Promise.all([
      SosAlert.find(filter)
        .populate('userId', 'name email phone emergencyContacts')
        .sort({ priorityRank: -1, createdAt: -1 }) // most urgent first
        .skip(skip)
        .limit(parseInt(limit)),
      SosAlert.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        alerts,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch SOS alerts.' });
  }
};

// @desc    Admin: Update SOS status
// @route   PATCH /api/admin/sos/:id/status
// @access  Admin
const updateSOSStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['active', 'acknowledged', 'resolved'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status.' });
    }

    const sos = await SosAlert.findById(req.params.id);
    if (!sos) {
      return res.status(404).json({ success: false, message: 'SOS alert not found.' });
    }

    const fromStatus = sos.status;
    sos.status = status;
    if (status === 'resolved') sos.resolvedAt = new Date();
    if (!sos.assignedAdmin) sos.assignedAdmin = req.user._id;
    await sos.save();

    await StatusLog.create({
      complaintId: sos._id,
      targetType: 'sos',
      changedBy: req.user._id,
      fromStatus,
      toStatus: status,
    });

    const io = req.app.get('io');
    if (io) {
      io.to('admins').emit('sos_updated', { _id: sos._id, status });
    }

    return res.status(200).json({ success: true, message: 'SOS status updated.', data: { sos } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update SOS status.' });
  }
};

module.exports = { createSOS, getMySOS, getAllSOS, updateSOSStatus };
