const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'autofair-super-secret-key-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

const signToken = (payload) => {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
};

const verifyToken = (token) => {
  return jwt.verify(token, JWT_SECRET);
};

const createAndSendToken = (user, res) => {
  const payload = {
    id: user._id,
    role: user.role,
    email: user.email,
  };
  const token = signToken(payload);

  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  };

  res.cookie('autofair_token', token, cookieOptions);

  return token;
};

module.exports = { signToken, verifyToken, createAndSendToken };
