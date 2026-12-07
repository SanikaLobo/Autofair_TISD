const express = require('express');
const { protect } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validate');
const wrap = require('../utils/wrap');
const c = require('../controllers/tripController');

const router = express.Router();
router.post('/', protect, validate(schemas.tripStart), wrap(c.startTrip));
router.get('/active', protect, wrap(c.activeTrip));
router.post('/:id/points', protect, validate(schemas.tripPoints), wrap(c.addPoints));
router.post('/:id/end', protect, wrap(c.endTrip));

// Public share links (no login), mounted at /t
const share = express.Router();
share.get('/:token', c.sharePage);
share.get('/:token/data', wrap(c.shareData));

module.exports = { router, share };
