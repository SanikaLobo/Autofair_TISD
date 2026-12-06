const express = require('express');
const router = express.Router();
const { scanMeter } = require('../controllers/ocrController');
const { protect } = require('../middleware/auth');

router.post('/scan', protect, scanMeter);

module.exports = router;
