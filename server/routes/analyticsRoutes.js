const express = require('express');
const {
  getDashboardData,
  getReportsData,
} = require('../controllers/analyticsController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);
router.get('/dashboard', getDashboardData);
router.get('/reports', getReportsData);

module.exports = router;
