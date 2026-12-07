const express = require('express');
const rateLimit = require('express-rate-limit');
const { phoneLogin, login, logout, getMe } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const wrap = require('../utils/wrap');
const { validate, schemas } = require('../middleware/validate');

const router = express.Router();

// Brute-force protection for login and register (override with AUTH_RATE_LIMIT)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT) || (process.env.NODE_ENV === 'production' ? 20 : 200),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again in 15 minutes.', code: 'RATE_LIMITED' },
});

router.post('/phone', authLimiter, validate(schemas.phoneLogin), wrap(phoneLogin));
router.post('/login', authLimiter, validate(schemas.login), login);
router.post('/logout', logout);
router.get('/me', protect, getMe);

module.exports = router;
