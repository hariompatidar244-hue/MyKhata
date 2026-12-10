const express = require('express');
const {
  getBudgets,
  upsertBudget,
  deleteBudget,
  copyPreviousMonthBudgets,
} = require('../controllers/budgetController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);
router.route('/').get(getBudgets).post(upsertBudget);
router.post('/copy-previous', copyPreviousMonthBudgets);
router.delete('/:id', deleteBudget);

module.exports = router;
