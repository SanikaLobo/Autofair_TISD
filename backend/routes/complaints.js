const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { upload, processUploadedFiles } = require('../middleware/upload');
const {
  createComplaint, getMyComplaints, getComplaint,
} = require('../controllers/complaintController');

router.post(
  '/',
  protect,
  upload.fields([{ name: 'meterImage', maxCount: 1 }, { name: 'images', maxCount: 3 }]),
  processUploadedFiles,
  createComplaint
);
router.get('/my', protect, getMyComplaints);
router.get('/:id', protect, getComplaint);

module.exports = router;
