const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { upload, processUploadedFiles } = require('../middleware/upload');
const { validate, schemas } = require('../middleware/validate');
const { estimateFare, verifyFare, getFareHistory, saveMeterScan } = require('../controllers/fareController');

// Public; the estimate is saved to history only when the user is logged in
const optionalAuth = (req, res, next) => {
  const hasToken = req.cookies?.autofair_token || req.headers.authorization?.startsWith('Bearer ');
  if (!hasToken) return next();
  return protect(req, res, next);
};

router.post('/estimate', optionalAuth, validate(schemas.fareEstimate), estimateFare);
router.post('/verify', protect, validate(schemas.fareVerify), verifyFare);
router.get('/history', protect, getFareHistory);
router.post('/scan', protect, upload.single('image'), processUploadedFiles, saveMeterScan);

module.exports = router;
