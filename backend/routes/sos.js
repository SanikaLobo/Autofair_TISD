const express = require('express');
const { protect } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validate');
const { createSOS, getMySOS } = require('../controllers/sosController');

const router = express.Router();

router.post('/', protect, validate(schemas.sos), createSOS);
router.get('/my', protect, getMySOS);

module.exports = router;
