const User = require('../models/User');
const RideHistory = require('../models/RideHistory');

// @desc    Get current user profile
// @route   GET /api/users/profile
// @access  Protected
const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    return res.status(200).json({ success: true, data: { user: user.toSafeObject() } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch profile.' });
  }
};

// @desc    Update user profile
// @route   PATCH /api/users/profile
// @access  Protected
const updateProfile = async (req, res) => {
  try {
    // The phone number is the login, so it cannot be changed here
    const { name, language, emergencyContacts, savedLocations } = req.body;

    const updateData = {};
    if (name) updateData.name = name.trim();
    if (language) updateData.language = language;
    if (emergencyContacts !== undefined) updateData.emergencyContacts = emergencyContacts;
    if (savedLocations !== undefined) updateData.savedLocations = savedLocations;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updateData },
      { new: true, runValidators: true }
    );

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      data: { user: user.toSafeObject() },
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(e => e.message);
      return res.status(400).json({ success: false, message: messages.join('. ') });
    }
    return res.status(500).json({ success: false, message: 'Failed to update profile.' });
  }
};

// @desc    Get ride history
// @route   GET /api/users/history
// @access  Protected
const getRideHistory = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const [history, total] = await Promise.all([
      RideHistory.find({ userId: req.user._id })
        .populate('estimateId', 'pickup dropoff totalFare distance')
        .populate('scanId', 'ocrValue confidence isManuallyVerified')
        .populate('complaintId', 'type status verdict')
        .populate('sosId', 'status priority')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      RideHistory.countDocuments({ userId: req.user._id }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        history,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch ride history.' });
  }
};

// @desc    Delete account (soft delete)
// @route   DELETE /api/users/account
// @access  Protected
const deleteAccount = async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user._id, { isActive: false });

    res.cookie('autofair_token', '', { httpOnly: true, expires: new Date(0) });

    return res.status(200).json({
      success: true,
      message: 'Account deactivated successfully.',
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to deactivate account.' });
  }
};

// @desc    Admin: Get all users
// @route   GET /api/admin/users
// @access  Admin
const getAllUsers = async (req, res) => {
  try {
    const { page = 1, limit = 20, search } = req.query;
    const filter = { role: 'user' };
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit)),
      User.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        users: users.map(u => u.toSafeObject()),
        pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / parseInt(limit)) },
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch users.' });
  }
};

module.exports = { getProfile, updateProfile, getRideHistory, deleteAccount, getAllUsers };
