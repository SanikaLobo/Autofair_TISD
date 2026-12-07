// Builds the Express app. server.js adds the HTTP server, Socket.IO and the database connection;
// tests import this file directly.
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const complaintRoutes = require('./routes/complaints');
const sosRoutes = require('./routes/sos');
const fareRoutes = require('./routes/fare');
const adminRoutes = require('./routes/admin');
const ocrRoutes = require('./routes/ocr');
const geoRoutes = require('./routes/geo');
const plateRoutes = require('./routes/plates');
const tripRoutes = require('./routes/trips');
const insightRoutes = require('./routes/insights');
const verifyRoutes = require('./routes/verify');

// Origins allowed to call the API with credentials:
// the web app, the Capacitor WebView (Android uses https://localhost, iOS capacitor://localhost),
// and anything extra listed in CORS_ORIGINS (comma-separated).
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'http://localhost:3000',
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
  ...(process.env.CORS_ORIGINS || '').split(','),
].map((o) => (o || '').trim()).filter(Boolean);

const corsOptions = {
  // Requests without an Origin header (native HTTP, curl, health checks) are allowed
  origin: (origin, cb) => cb(null, !origin || allowedOrigins.includes(origin)),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

const createApp = () => {
  const app = express();
  app.set('trust proxy', 1); // correct client IPs behind Render/Railway/Fly proxies

  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    // The API only serves JSON: forbid everything a browser could load from it
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
  }));
  app.use(cors(corsOptions));
  app.use(rateLimit({
    windowMs: 15 * 60 * 1000,
    max: Number(process.env.GLOBAL_RATE_LIMIT) || (process.env.NODE_ENV === 'production' ? 300 : 3000),
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many requests. Please slow down.', code: 'RATE_LIMITED' },
  }));
  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  }
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(cookieParser());

  app.get('/health', (req, res) => {
    res.status(200).json({
      success: true,
      message: 'AutoFair API is running',
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
    });
  });

  app.use('/api/verify', verifyRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/complaints', complaintRoutes);
  app.use('/api/sos', sosRoutes);
  app.use('/api/fare', fareRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/ocr', ocrRoutes);
  app.use('/api/geo', geoRoutes);
  app.use('/api/plates', plateRoutes);
  app.use('/api/trips', tripRoutes.router);
  app.use('/api/insights', insightRoutes);
  app.use('/t', tripRoutes.share); // live ride links for family

  app.use((req, res) => {
    res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found.`, code: 'NOT_FOUND' });
  });

  // Every error leaves the API as { success: false, message, code }
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.name === 'ValidationError') {
      const message = Object.values(err.errors).map((e) => e.message).join('. ');
      return res.status(400).json({ success: false, message, code: 'VALIDATION_ERROR' });
    }
    if (err.code === 11000) {
      const field = Object.keys(err.keyValue || {})[0] || 'value';
      return res.status(409).json({ success: false, message: `${field} already exists.`, code: 'DUPLICATE' });
    }
    if (err.name === 'MulterError' || err.message?.includes('Only image files')) {
      return res.status(400).json({ success: false, message: err.message, code: 'UPLOAD_ERROR' });
    }
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ success: false, message: 'Request body is not valid JSON.', code: 'BAD_JSON' });
    }
    console.error('Unhandled error:', err);
    return res.status(err.status || 500).json({
      success: false,
      message: err.status ? err.message : 'Internal server error.',
      code: 'SERVER_ERROR',
    });
  });

  return app;
};

module.exports = { createApp, allowedOrigins };
