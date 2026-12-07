const express = require('express');
const { protect } = require('../middleware/auth');
const wrap = require('../utils/wrap');
const { heatmap } = require('../controllers/insightsController');

const router = express.Router();
router.get('/heatmap', protect, wrap(heatmap));

module.exports = router;
