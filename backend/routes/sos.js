const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { createSOS, getMySOS } = require('../controllers/sosController');

router.post('/', protect, createSOS);
router.get('/my', protect, getMySOS);

module.exports = router;
