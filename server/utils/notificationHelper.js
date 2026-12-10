const Notification = require('../models/Notification');
const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');
const { getISTParts, getMonthRangeIST } = require('./dateRange');
const { formatINR, calcPercent } = require('./money');

const createNotification = async ({
  userId,
  type,
  title,
  message,
  severity = 'info',
  dedupeKey = null,
  meta = {},
}) => {
  if (dedupeKey) {
    const existing = await Notification.findOne({ user: userId, dedupeKey });
    if (existing) {
      return null;
    }
  }

  return Notification.create({
    user: userId,
    type,
    title,
    message,
    severity,
    dedupeKey,
    meta,
  });
};

const evaluateBudgetAlerts = async ({ userId, categoryId, date, defaultThreshold = 80 }) => {
  const { year, month } = getISTParts(new Date(date));
  const { start, end } = getMonthRangeIST(year, month);

  const budgets = await Budget.find({
    user: userId,
    year,
    month,
    $or: [{ scope: 'total' }, { scope: 'category', category: categoryId }],
  }).populate('category', 'name');

  if (!budgets.length) return [];

  const triggeredAlerts = [];

  for (const budget of budgets) {
    const match = {
      user: userId,
      type: 'expense',
      date: { $gte: start, $lte: end },
    };
    if (budget.scope === 'category' && budget.category) {
      match.category = budget.category._id;
    }

    const agg = await Transaction.aggregate([
      { $match: match },
      { $group: { _id: null, totalPaise: { $sum: '$amountPaise' } } },
    ]);

    const spentPaise = agg[0]?.totalPaise || 0;
    const pct = calcPercent(spentPaise, budget.amountPaise);
    const threshold = budget.alertThreshold || defaultThreshold || 80;
    const label =
      budget.scope === 'total'
        ? 'Total Monthly Budget'
        : `${budget.category?.name || 'Category'} Budget`;

    if (pct >= 100) {
      const notif = await createNotification({
        userId,
        type: 'budget_exceeded',
        title: `${label} Exceeded`,
        message: `You have spent ${formatINR(spentPaise)} (${pct}%) against your ${formatINR(budget.amountPaise)} limit.`,
        severity: 'error',
        dedupeKey: `budget_exceeded:${budget._id}:${year}-${month}`,
        meta: { budgetId: budget._id, spentPaise, limitPaise: budget.amountPaise, pct },
      });
      if (notif) triggeredAlerts.push(notif);
    } else if (pct >= threshold) {
      const notif = await createNotification({
        userId,
        type: 'budget_warning',
        title: `${label} Nearly Exceeded`,
        message: `You have used ${pct}% (${formatINR(spentPaise)} of ${formatINR(budget.amountPaise)}).`,
        severity: 'warning',
        dedupeKey: `budget_warning:${budget._id}:${year}-${month}`,
        meta: { budgetId: budget._id, spentPaise, limitPaise: budget.amountPaise, pct },
      });
      if (notif) triggeredAlerts.push(notif);
    }
  }

  return triggeredAlerts;
};

module.exports = {
  createNotification,
  evaluateBudgetAlerts,
};
