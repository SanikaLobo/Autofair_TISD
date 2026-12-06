const express = require('express');
const { protect } = require('../middleware/auth');
const { upload, processUploadedFiles } = require('../middleware/upload');
const { validate, schemas } = require('../middleware/validate');
const { createComplaint, getMyComplaints, getComplaint } = require('../controllers/complaintController');

const router = express.Router();

router.post(
  '/',
  protect,
  upload.fields([{ name: 'meterImage', maxCount: 1 }, { name: 'images', maxCount: 3 }]),
  processUploadedFiles,
  validate(schemas.complaint),
  createComplaint
);
router.get('/my', protect, getMyComplaints);
router.get('/:id', protect, getComplaint);

module.exports = router;
