const Complaint = require('../models/Complaint');
const SosAlert = require('../models/SosAlert');
const FareEstimate = require('../models/FareEstimate');
const RideHistory = require('../models/RideHistory');
const { StatusLog } = require('../models/Logs');

// @desc    Create a new complaint
// @route   POST /api/complaints
// @access  Protected
const createComplaint = async (req, res) => {
  try {
    const {
      type, categories, description, meterImage, ocrValue, ocrConfidence,
      isManuallyVerified, expectedFare, actualFare, difference, differencePercent,
      verdict, location, route, autoPlate, images,
    } = req.body;

    if (!type) {
      return res.status(400).json({ success: false, message: 'Complaint type is required.' });
    }

    // Map frontend camelCase to backend snake_case
    const categoryMap = {
      rudeBehavior: 'rude_behavior',
      verbalAbuse: 'verbal_abuse',
      refusalToGo: 'refusal_to_go',
      unsafeDriving: 'unsafe_driving',
      routeManipulation: 'route_manipulation',
      physicalThreat: 'physical_threat',
      badAttitude: 'bad_attitude',
      overcharging: 'overcharging',
      harassment: 'harassment',
      other: 'other'
    };

    let rawCategories = categories;
    if (typeof categories === 'string') {
      try {
        rawCategories = JSON.parse(categories);
      } catch (e) {
        rawCategories = [categories];
      }
    }
    
    const parsedCategories = (Array.isArray(rawCategories) ? rawCategories : [])
      .map(cat => categoryMap[cat] || cat);

    let parsedLocation = location;
    if (typeof location === 'string') {
      try {
        parsedLocation = JSON.parse(location);
      } catch (e) {
        parsedLocation = undefined;
      }
    }

    let parsedRoute = route;
    if (typeof route === 'string') {
      try {
        parsedRoute = JSON.parse(route);
      } catch (e) {
        parsedRoute = undefined;
      }
    }

    const complaintData = {
      userId: req.user._id,
      type,
      categories: Array.isArray(parsedCategories) ? parsedCategories : [],
      description,
      meterImage: req.processedFile || meterImage,
      images: req.processedFiles || images || [],
      ocrValue,
      ocrConfidence,
      isManuallyVerified,
      expectedFare,
      actualFare,
      difference,
      differencePercent,
      verdict,
      location: parsedLocation,
      route: parsedRoute,
      autoPlate,
      status: 'pending',
      priority: verdict === 'likely_overcharged' ? 'high' : 'normal',
    };

    console.log('Saving complaint with data:', { 
      type, 
      categories: complaintData.categories, 
      hasMeterImage: !!complaintData.meterImage,
      numImages: complaintData.images.length 
    });

    const complaint = await Complaint.create(complaintData);
    console.log('Complaint created successfully:', complaint._id);

    // Create ride history entry
    await RideHistory.create({
      userId: req.user._id,
      complaintId: complaint._id,
      verdict,
      route: route ? { pickup: route.pickup, dropoff: route.dropoff } : undefined,
      totalFare: actualFare,
      meterReading: ocrValue,
    });

    // Emit socket event for real-time admin notification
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

    return res.status(201).json({
      success: true,
      message: 'Complaint submitted successfully.',
      data: { complaint },
    });
  } catch (error) {
    console.error('Create complaint error:', error);
    return res.status(500).json({ success: false, message: 'Failed to submit complaint.' });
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
    if (status) filter.status = status;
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
        .sort({ priority: -1, createdAt: -1 })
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

    return res.status(200).json({
      success: true,
      data: {
        overview: {
          totalComplaints,
          totalSOS,
          pendingComplaints,
          resolvedComplaints,
        },
        typeBreakdown,
        verdictBreakdown,
        dailyTrend,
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
