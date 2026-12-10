const mongoose = require('mongoose');
const Budget = require('../models/Budget');
const Category = require('../models/Category');
const Transaction = require('../models/Transaction');
const { toPaise, toRupees, calcPercent } = require('../utils/money');
const { getISTParts, getMonthRangeIST } = require('../utils/dateRange');

const computeBudgetMetrics = (budgetDoc, spentPaise) => {
  const limitPaise = budgetDoc.amountPaise;
  const remainingPaise = limitPaise - spentPaise;
  const pct = calcPercent(spentPaise, limitPaise);
  const threshold = budgetDoc.alertThreshold || 80;

  let status = 'ok';
  if (pct >= 100) status = 'exceeded';
  else if (pct >= threshold) status = 'warning';

  return {
    _id: budgetDoc._id,
    month: budgetDoc.month,
    year: budgetDoc.year,
    scope: budgetDoc.scope,
    category: budgetDoc.category,
    amount: toRupees(limitPaise),
    amountPaise: limitPaise,
    spent: toRupees(spentPaise),
    spentPaise,
    remaining: toRupees(remainingPaise),
    remainingPaise,
    percentage: pct,
    alertThreshold: threshold,
    status,
  };
};

const getBudgets = async (req, res, next) => {
  try {
    const nowParts = getISTParts(new Date());
    const month = Math.min(12, Math.max(1, parseInt(req.query.month, 10) || nowParts.month));
    const year = Math.min(2100, Math.max(2000, parseInt(req.query.year, 10) || nowParts.year));

    const { start, end } = getMonthRangeIST(year, month);

    const [budgets, expenseAgg, incomeAgg] = await Promise.all([
      Budget.find({ user: req.user._id, month, year })
        .populate('category', 'name icon color type')
        .sort({ scope: -1, createdAt: 1 }),
      Transaction.aggregate([
        {
          $match: {
            user: req.user._id,
            type: 'expense',
            date: { $gte: start, $lte: end },
          },
        },
        {
          $group: {
            _id: '$category',
            totalPaise: { $sum: '$amountPaise' },
          },
        },
      ]),
      Transaction.aggregate([
        {
          $match: {
            user: req.user._id,
            type: 'income',
            date: { $gte: start, $lte: end },
          },
        },
        {
          $group: {
            _id: null,
            totalPaise: { $sum: '$amountPaise' },
          },
        },
      ]),
    ]);

    const spentByCategory = new Map(
      expenseAgg.map((row) => [String(row._id), row.totalPaise])
    );

    const totalMonthExpensePaise = expenseAgg.reduce(
      (sum, row) => sum + row.totalPaise,
      0
    );
    const totalMonthIncomePaise = incomeAgg[0]?.totalPaise || 0;

    let totalBudget = null;
    const categoryBudgets = [];
    let allocatedCategoryPaise = 0;

    for (const b of budgets) {
      if (b.scope === 'total') {
        totalBudget = computeBudgetMetrics(b, totalMonthExpensePaise);
      } else {
        const catId = b.category ? String(b.category._id) : null;
        const spentPaise = catId ? spentByCategory.get(catId) || 0 : 0;
        allocatedCategoryPaise += b.amountPaise;
        categoryBudgets.push(computeBudgetMetrics(b, spentPaise));
      }
    }

    categoryBudgets.sort((a, b) => b.percentage - a.percentage);

    res.json({
      success: true,
      month,
      year,
      totalBudget,
      categoryBudgets,
      summary: {
        totalMonthExpenses: toRupees(totalMonthExpensePaise),
        totalMonthIncome: toRupees(totalMonthIncomePaise),
        totalAllocatedCategoryBudgets: toRupees(allocatedCategoryPaise),
        warningCount:
          (totalBudget?.status === 'warning' ? 1 : 0) +
          categoryBudgets.filter((b) => b.status === 'warning').length,
        exceededCount:
          (totalBudget?.status === 'exceeded' ? 1 : 0) +
          categoryBudgets.filter((b) => b.status === 'exceeded').length,
      },
    });
  } catch (err) {
    next(err);
  }
};

const upsertBudget = async (req, res, next) => {
  try {
    const nowParts = getISTParts(new Date());
    const month = parseInt(req.body.month, 10) || nowParts.month;
    const year = parseInt(req.body.year, 10) || nowParts.year;
    const scope = req.body.scope === 'total' ? 'total' : 'category';
    const alertThreshold = Math.min(
      99,
      Math.max(50, parseInt(req.body.alertThreshold, 10) || req.user.settings?.budgetAlertThreshold || 80)
    );

    if (month < 1 || month > 12 || year < 2000 || year > 2100) {
      return res.status(400).json({
        success: false,
        message: 'Invalid month or year.',
      });
    }

    let amountPaise;
    try {
      amountPaise = toPaise(req.body.amount);
    } catch (e) {
      return res.status(400).json({ success: false, message: e.message });
    }

    let categoryId = null;
    if (scope === 'category') {
      if (!req.body.category || !mongoose.Types.ObjectId.isValid(req.body.category)) {
        return res.status(400).json({
          success: false,
          message: 'Please select an expense category.',
        });
      }
      const catDoc = await Category.findOne({
        _id: req.body.category,
        user: req.user._id,
        type: 'expense',
      });
      if (!catDoc) {
        return res.status(404).json({
          success: false,
          message: 'Expense category not found.',
        });
      }
      categoryId = catDoc._id;
    }

    const budget = await Budget.findOneAndUpdate(
      {
        user: req.user._id,
        month,
        year,
        scope,
        category: categoryId,
      },
      {
        $set: {
          amountPaise,
          alertThreshold,
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    ).populate('category', 'name icon color type');

    res.status(200).json({
      success: true,
      message: `${scope === 'total' ? 'Monthly total budget' : 'Category budget'} saved successfully.`,
      budget,
    });
  } catch (err) {
    next(err);
  }
};

const deleteBudget = async (req, res, next) => {
  try {
    const budget = await Budget.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!budget) {
      return res.status(404).json({
        success: false,
        message: 'Budget not found.',
      });
    }

    res.json({
      success: true,
      message: 'Budget deleted successfully.',
    });
  } catch (err) {
    next(err);
  }
};

const copyPreviousMonthBudgets = async (req, res, next) => {
  try {
    const nowParts = getISTParts(new Date());
    const month = parseInt(req.body.month, 10) || nowParts.month;
    const year = parseInt(req.body.year, 10) || nowParts.year;

    let prevMonth = month - 1;
    let prevYear = year;
    if (prevMonth === 0) {
      prevMonth = 12;
      prevYear -= 1;
    }

    const prevBudgets = await Budget.find({
      user: req.user._id,
      month: prevMonth,
      year: prevYear,
    });

    if (!prevBudgets.length) {
      return res.status(404).json({
        success: false,
        message: 'No budgets found in the previous month to copy.',
      });
    }

    let copiedCount = 0;
    for (const pb of prevBudgets) {
      const exists = await Budget.findOne({
        user: req.user._id,
        month,
        year,
        scope: pb.scope,
        category: pb.category,
      });
      if (!exists) {
        await Budget.create({
          user: req.user._id,
          month,
          year,
          scope: pb.scope,
          category: pb.category,
          amountPaise: pb.amountPaise,
          alertThreshold: pb.alertThreshold,
        });
        copiedCount += 1;
      }
    }

    res.json({
      success: true,
      copiedCount,
      message:
        copiedCount > 0
          ? `Copied ${copiedCount} budget(s) from previous month.`
          : 'All budgets from previous month already exist for this month.',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getBudgets,
  upsertBudget,
  deleteBudget,
  copyPreviousMonthBudgets,
};
