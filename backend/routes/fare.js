const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { upload, processUploadedFiles } = require('../middleware/upload');
const { 
  estimateFare, verifyFare, getFareHistory, saveMeterScan, 
  searchAddress, reverseGeocode 
} = require('../controllers/fareController');

// Fare estimation - public; saves the estimate only when the user is logged in
const optionalAuth = (req, res, next) => {
  const hasToken = (req.cookies && req.cookies.autofair_token) ||
    (req.headers.authorization && req.headers.authorization.startsWith('Bearer '));
  if (!hasToken) return next();
  return protect(req, res, next);
};
router.post('/estimate', optionalAuth, estimateFare);

router.post('/verify', protect, verifyFare);
router.get('/history', protect, getFareHistory);
router.post('/scan', protect, upload.single('image'), processUploadedFiles, saveMeterScan);

// Geocoding Proxy (to avoid CORS and handle User-Agent)
router.get('/search', searchAddress);
router.get('/reverse', reverseGeocode);

module.exports = router;
