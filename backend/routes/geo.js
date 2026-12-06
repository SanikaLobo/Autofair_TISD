const express = require('express');
const rateLimit = require('express-rate-limit');
const { searchPlaces, nearbyPlaces, reverseGeocode, getRoute } = require('../controllers/geoController');

const router = express.Router();

// Public endpoints that call free third-party services: keep usage modest
router.use(rateLimit({
  windowMs: 60 * 1000,
  max: Number(process.env.GEO_RATE_LIMIT) || 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many map requests. Please wait a moment.', code: 'RATE_LIMITED' },
}));

router.get('/search', searchPlaces);
router.get('/nearby', nearbyPlaces);
router.get('/reverse', reverseGeocode);
router.get('/route', getRoute);

module.exports = router;
