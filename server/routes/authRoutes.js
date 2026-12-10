const express = require('express');
const rateLimit = require('express-rate-limit');
const {
  getRegistrationStatus,
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
  exportAllData,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again in 15 minutes.',
  },
});

router.get('/registration-status', getRegistrationStatus);
router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);

router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);
router.put('/change-password', protect, changePassword);
router.get('/export', protect, exportAllData);

module.exports = router;
