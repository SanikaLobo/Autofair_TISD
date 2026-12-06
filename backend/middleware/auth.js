const { verifyToken } = require('../utils/jwt');
const User = require('../models/User');

const protect = async (req, res, next) => {
  try {
    // Mobile app: "Authorization: Bearer <token>". Web app: HttpOnly cookie.
    let token;
    if (req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies?.autofair_token) {
      token = req.cookies.autofair_token;
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Not authenticated. Please log in.',
        code: 'UNAUTHENTICATED',
      });
    }

    const decoded = verifyToken(token);

    const user = await User.findById(decoded.id).select('-passwordHash');
    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'User not found or account deactivated.',
        code: 'UNAUTHENTICATED',
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ success: false, message: 'Invalid token.', code: 'UNAUTHENTICATED' });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Token expired. Please log in again.', code: 'UNAUTHENTICATED' });
    }
    return res.status(500).json({ success: false, message: 'Authentication error.', code: 'SERVER_ERROR' });
  }
};

const restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to perform this action.',
        code: 'FORBIDDEN',
      });
    }
    next();
  };
};

const adminOnly = [protect, restrictTo('admin')];

module.exports = { protect, restrictTo, adminOnly };
