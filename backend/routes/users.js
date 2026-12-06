const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { getProfile, updateProfile, getRideHistory, deleteAccount } = require('../controllers/userController');

router.get('/profile', protect, getProfile);
router.patch('/profile', protect, updateProfile);
router.get('/history', protect, getRideHistory);
router.delete('/account', protect, deleteAccount);

module.exports = router;
