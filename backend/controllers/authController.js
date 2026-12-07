const User = require('../models/User');
const { createAndSendToken } = require('../utils/jwt');

const { verifyPhoneProof } = require('../utils/phoneAuth');

// @desc    Passenger sign-in with phone + OTP. One account per phone number.
//          A new number without a name gets { needsName: true }; the app asks for the name and sends again.
// @route   POST /api/auth/phone
// @access  Public
const phoneLogin = async (req, res) => {
  let phone;
  try {
    phone = await verifyPhoneProof(req.body.proof);
  } catch (error) {
    return res.status(401).json({ success: false, message: error.message || 'OTP could not be verified.', code: 'BAD_OTP' });
  }

  let user = await User.findOne({ phone });
  if (user && !user.isActive) {
    return res.status(401).json({ success: false, message: 'Account has been deactivated. Contact support.' });
  }
  if (user && user.role === 'admin') {
    return res.status(403).json({ success: false, message: 'Admins sign in on the admin portal.' });
  }
  if (!user) {
    if (!req.body.name) return res.status(200).json({ success: true, data: { needsName: true } });
    user = await User.create({ name: req.body.name, phone, language: req.body.language || 'en', role: 'user' });
  }

  user.lastLogin = new Date();
  await user.save({ validateBeforeSave: false });
  const token = createAndSendToken(user, res);
  return res.status(200).json({ success: true, data: { user: user.toSafeObject(), token } });
};

// @desc    Admin login (email + password)
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Account has been deactivated. Contact support.',
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const token = createAndSendToken(user, res);

    return res.status(200).json({
      success: true,
      message: 'Logged in successfully.',
      data: {
        user: user.toSafeObject(),
        token,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ success: false, message: 'Server error during login.' });
  }
};

// @desc    Logout user
// @route   POST /api/auth/logout
// @access  Protected
const logout = (req, res) => {
  res.cookie('autofair_token', '', {
    httpOnly: true,
    expires: new Date(0),
  });
  return res.status(200).json({ success: true, message: 'Logged out successfully.' });
};

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Protected
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    return res.status(200).json({
      success: true,
      data: { user: user.toSafeObject() },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = { phoneLogin, login, logout, getMe };
