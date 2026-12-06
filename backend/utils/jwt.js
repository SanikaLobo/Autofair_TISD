const jwt = require('jsonwebtoken');

const isProduction = process.env.NODE_ENV === 'production';

// In production the server must not start without a real secret.
// In development a fixed value is used so the app runs out of the box.
if (!process.env.JWT_SECRET && isProduction) {
  throw new Error('JWT_SECRET must be set when NODE_ENV=production.');
}
const JWT_SECRET = process.env.JWT_SECRET || 'autofair-dev-only-secret';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

const signToken = (payload) => jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

const verifyToken = (token) => jwt.verify(token, JWT_SECRET);

// Sets the HttpOnly cookie used by the web app and returns the token,
// which the mobile app stores securely and sends as "Authorization: Bearer".
const createAndSendToken = (user, res) => {
  const token = signToken({ id: user._id, role: user.role, email: user.email });

  res.cookie('autofair_token', token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'strict' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });

  return token;
};

module.exports = { signToken, verifyToken, createAndSendToken };
