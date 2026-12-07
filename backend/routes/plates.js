const express = require('express');
const { protect } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validate');
const wrap = require('../utils/wrap');
const { getPlate, reviewPlate, reportRefusal } = require('../controllers/plateController');

const router = express.Router();

router.post('/refusal', protect, validate(schemas.refusal), wrap(reportRefusal));
router.get('/:plate', protect, wrap(getPlate));
router.post('/:plate/reviews', protect, validate(schemas.review), wrap(reviewPlate));

module.exports = router;
