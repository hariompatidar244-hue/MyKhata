const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const SavingsGoal = require('../models/SavingsGoal');
const { LOCATIONS, PAYMENT_METHODS } = require('../utils/constants');
const { toRupees, calcPercent } = require('../utils/money');
const {
  getISTParts,
  getMonthRangeIST,
  getISTDateRange,
  istStartOfDay,
  istEndOfDay,
} = require('../utils/dateRange');

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const buildMatch = (userId, { preset, startDate, endDate, location }) => {
  const match = { user: userId };
  if (location && LOCATIONS.includes(location)) {
    match.location = location;
  }
  const effectivePreset =
    preset || (startDate || endDate ? 'custom' : 'this_month');
  if (effectivePreset !== 'all') {
    const { start, end } = getISTDateRange(effectivePreset, startDate, endDate);
    if (start || end) {
      match.date = {};
      if (start) match.date.$gte = start;
      if (end) match.date.$lte = end;
    }
  }
  return match;
};

const summarizeTypes = (rows) => {
  let incomePaise = 0;
  let expensePaise = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  for (const r of rows) {
    if (r._id === 'income') {
      incomePaise = r.totalPaise;
      incomeCount = r.count;
    } else if (r._id === 'expense') {
      expensePaise = r.totalPaise;
      expenseCount = r.count;
    }
  }

  const savingsPaise = incomePaise - expensePaise;
  const savingsPercentage =
    incomePaise > 0 ? calcPercent(savingsPaise, incomePaise) : 0;

  return {
    incomePaise,
    expensePaise,
    savingsPaise,
    totalIncome: toRupees(incomePaise),
    totalExpenses: toRupees(expensePaise),
    totalSavings: toRupees(savingsPaise),
    savingsPercentage,
    incomeCount,
    expenseCount,
    transactionCount: incomeCount + expenseCount,
  };
};

const pctDelta = (current, previous) => {
  if (!previous && !current) return 0;
  if (!previous) return current > 0 ? 100 : -100;
  return Number((((current - previous) / Math.abs(previous)) * 100).toFixed(1));
};

const formatDisplayFromKey = (yyyyMmDd) => {
  if (!yyyyMmDd) return '';
  const [y, m, d] = yyyyMmDd.split('-');
  return `${d}-${m}-${y}`;
};

const getDashboardData = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { preset = 'this_month', startDate, endDate, location } = req.query;
    const match = buildMatch(userId, { preset, startDate, endDate, location });

    const nowParts = getISTParts(new Date());
    const curMonthRange = getMonthRangeIST(nowParts.year, nowParts.month);
    let prevMonthNum = nowParts.month - 1;
    let prevYearNum = nowParts.year;
    if (prevMonthNum === 0) {
      prevMonthNum = 12;
      prevYearNum -= 1;
    }
    const prevMonthRange = getMonthRangeIST(prevYearNum, prevMonthNum);

    // Last 6 months window for Income vs Expense & Monthly Trend & Location Comparison
    let sixStartMonth = nowParts.month - 5;
    let sixStartYear = nowParts.year;
    if (sixStartMonth <= 0) {
      sixStartMonth += 12;
      sixStartYear -= 1;
    }
    const sixMonthStart = istStartOfDay(sixStartYear, sixStartMonth, 1);
    const sixMonthEnd = curMonthRange.end;

    const sixMonthMatch = {
      user: userId,
      date: { $gte: sixMonthStart, $lte: sixMonthEnd },
      ...(location && LOCATIONS.includes(location) ? { location } : {}),
    };

    const [
      filteredTypeAgg,
      filteredDistinctMonthsAgg,
      allExpenseMonthsAgg,
      curMonthAgg,
      prevMonthAgg,
      categoryExpenseAgg,
      highestDayAgg,
      locationAgg,
      locationCategoryAgg,
      sixMonthTrendAgg,
      locationSixMonthAgg,
      dailyTrendAgg,
      recentTransactions,
      currentBudgets,
      currentMonthCategorySpend,
      savingsGoals,
    ] = await Promise.all([
      // 1. Filtered summary
      Transaction.aggregate([
        { $match: match },
        {
          $group: {
            _id: '$type',
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
      ]),
      // 2. Distinct expense months in filtered range
      Transaction.aggregate([
        { $match: { ...match, type: 'expense' } },
        {
          $group: {
            _id: {
              year: { $year: { date: '$date', timezone: 'Asia/Kolkata' } },
              month: { $month: { date: '$date', timezone: 'Asia/Kolkata' } },
            },
          },
        },
      ]),
      // 3. Overall all-time monthly expense totals (for global monthly avg)
      Transaction.aggregate([
        {
          $match: {
            user: userId,
            type: 'expense',
            ...(location && LOCATIONS.includes(location) ? { location } : {}),
          },
        },
        {
          $group: {
            _id: {
              year: { $year: { date: '$date', timezone: 'Asia/Kolkata' } },
              month: { $month: { date: '$date', timezone: 'Asia/Kolkata' } },
            },
            totalPaise: { $sum: '$amountPaise' },
          },
        },
      ]),
      // 4. Current month summary
      Transaction.aggregate([
        {
          $match: {
            user: userId,
            date: { $gte: curMonthRange.start, $lte: curMonthRange.end },
            ...(location && LOCATIONS.includes(location) ? { location } : {}),
          },
        },
        {
          $group: {
            _id: '$type',
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
      ]),
      // 5. Previous month summary
      Transaction.aggregate([
        {
          $match: {
            user: userId,
            date: { $gte: prevMonthRange.start, $lte: prevMonthRange.end },
            ...(location && LOCATIONS.includes(location) ? { location } : {}),
          },
        },
        {
          $group: {
            _id: '$type',
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
      ]),
      // 6. Category-wise expenses in filtered range
      Transaction.aggregate([
        { $match: { ...match, type: 'expense' } },
        {
          $group: {
            _id: '$category',
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
        {
          $lookup: {
            from: 'categories',
            localField: '_id',
            foreignField: '_id',
            as: 'cat',
          },
        },
        { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
        { $sort: { totalPaise: -1 } },
      ]),
      // 7. Highest spending day in filtered range
      Transaction.aggregate([
        { $match: { ...match, type: 'expense' } },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: '$date',
                timezone: 'Asia/Kolkata',
              },
            },
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
        { $sort: { totalPaise: -1 } },
        { $limit: 1 },
      ]),
      // 8. Location-wise income & expense in filtered range
      Transaction.aggregate([
        { $match: match },
        {
          $group: {
            _id: { location: '$location', type: '$type' },
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
      ]),
      // 9. Category-wise spending by location
      Transaction.aggregate([
        { $match: { ...match, type: 'expense' } },
        {
          $group: {
            _id: { location: '$location', category: '$category' },
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
        {
          $lookup: {
            from: 'categories',
            localField: '_id.category',
            foreignField: '_id',
            as: 'cat',
          },
        },
        { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
        { $sort: { totalPaise: -1 } },
      ]),
      // 10. 6-month Income vs Expense & Spending trend
      Transaction.aggregate([
        { $match: sixMonthMatch },
        {
          $group: {
            _id: {
              year: { $year: { date: '$date', timezone: 'Asia/Kolkata' } },
              month: { $month: { date: '$date', timezone: 'Asia/Kolkata' } },
              type: '$type',
            },
            totalPaise: { $sum: '$amountPaise' },
          },
        },
      ]),
      // 11. 6-month Location-wise expense comparison
      Transaction.aggregate([
        {
          $match: {
            user: userId,
            type: 'expense',
            date: { $gte: sixMonthStart, $lte: sixMonthEnd },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: { date: '$date', timezone: 'Asia/Kolkata' } },
              month: { $month: { date: '$date', timezone: 'Asia/Kolkata' } },
              location: '$location',
            },
            totalPaise: { $sum: '$amountPaise' },
          },
        },
      ]),
      // 12. Daily spending trend in filtered range
      Transaction.aggregate([
        { $match: match },
        {
          $group: {
            _id: {
              day: {
                $dateToString: {
                  format: '%Y-%m-%d',
                  date: '$date',
                  timezone: 'Asia/Kolkata',
                },
              },
              type: '$type',
            },
            totalPaise: { $sum: '$amountPaise' },
          },
        },
        { $sort: { '_id.day': 1 } },
      ]),
      // 13. Recent transactions
      Transaction.find(match)
        .populate('category', 'name type icon color')
        .sort({ date: -1, createdAt: -1 })
        .limit(8),
      // 14. Current month budgets
      Budget.find({
        user: userId,
        month: nowParts.month,
        year: nowParts.year,
      }).populate('category', 'name icon color'),
      // 15. Current month expense spend by category (for budgets)
      Transaction.aggregate([
        {
          $match: {
            user: userId,
            type: 'expense',
            date: { $gte: curMonthRange.start, $lte: curMonthRange.end },
          },
        },
        {
          $group: {
            _id: '$category',
            totalPaise: { $sum: '$amountPaise' },
          },
        },
      ]),
      // 16. Savings goals
      SavingsGoal.find({ user: userId }).sort({ status: 1, createdAt: -1 }),
    ]);

    const summary = summarizeTypes(filteredTypeAgg);
    const activeMonthsInRange = Math.max(1, filteredDistinctMonthsAgg.length);
    const monthlyAverageExpenses = toRupees(
      Math.round(summary.expensePaise / activeMonthsInRange)
    );

    const allMonthsCount = allExpenseMonthsAgg.length;
    const allTimeExpensePaise = allExpenseMonthsAgg.reduce(
      (s, m) => s + m.totalPaise,
      0
    );
    const allTimeMonthlyAverageExpenses =
      allMonthsCount > 0
        ? toRupees(Math.round(allTimeExpensePaise / allMonthsCount))
        : 0;

    const currentMonthSummary = summarizeTypes(curMonthAgg);
    const previousMonthSummary = summarizeTypes(prevMonthAgg);

    const categoryBreakdown = categoryExpenseAgg.map((row) => ({
      categoryId: row._id,
      name: row.cat?.name || 'Uncategorized',
      color: row.cat?.color || '#64748b',
      icon: row.cat?.icon || 'Tag',
      amount: toRupees(row.totalPaise),
      count: row.count,
      percentage: calcPercent(row.totalPaise, summary.expensePaise),
    }));

    const highestExpenseCategory = categoryBreakdown[0] || null;
    const highestSpendingDay = highestDayAgg[0]
      ? {
          date: highestDayAgg[0]._id,
          displayDate: formatDisplayFromKey(highestDayAgg[0]._id),
          amount: toRupees(highestDayAgg[0].totalPaise),
          count: highestDayAgg[0].count,
        }
      : null;

    // Location breakdown
    const locMap = new Map();
    for (const loc of LOCATIONS) {
      locMap.set(loc, {
        location: loc,
        incomePaise: 0,
        expensePaise: 0,
        incomeCount: 0,
        expenseCount: 0,
        categories: [],
      });
    }
    for (const row of locationAgg) {
      const entry = locMap.get(row._id.location);
      if (!entry) continue;
      if (row._id.type === 'income') {
        entry.incomePaise += row.totalPaise;
        entry.incomeCount += row.count;
      } else {
        entry.expensePaise += row.totalPaise;
        entry.expenseCount += row.count;
      }
    }
    for (const row of locationCategoryAgg) {
      const entry = locMap.get(row._id.location);
      if (!entry) continue;
      entry.categories.push({
        categoryId: row._id.category,
        name: row.cat?.name || 'Uncategorized',
        color: row.cat?.color || '#64748b',
        amount: toRupees(row.totalPaise),
        count: row.count,
        percentage: calcPercent(row.totalPaise, entry.expensePaise),
      });
    }

    const locationBreakdown = LOCATIONS.map((loc) => {
      const entry = locMap.get(loc);
      const savingsPaise = entry.incomePaise - entry.expensePaise;
      return {
        location: loc,
        income: toRupees(entry.incomePaise),
        expenses: toRupees(entry.expensePaise),
        savings: toRupees(savingsPaise),
        savingsPercentage:
          entry.incomePaise > 0
            ? calcPercent(savingsPaise, entry.incomePaise)
            : 0,
        expensePercentage: calcPercent(entry.expensePaise, summary.expensePaise),
        transactionCount: entry.incomeCount + entry.expenseCount,
        topCategories: entry.categories.slice(0, 5),
      };
    });

    // Build ordered 6-month series
    const monthlyTrend = [];
    const locationMonthlyComparison = [];
    for (let i = 0; i < 6; i += 1) {
      let m = sixStartMonth + i;
      let y = sixStartYear;
      if (m > 12) {
        m -= 12;
        y += 1;
      }
      const label = `${MONTH_NAMES[m - 1]} ${String(y).slice(-2)}`;

      let incPaise = 0;
      let expPaise = 0;
      for (const row of sixMonthTrendAgg) {
        if (row._id.year === y && row._id.month === m) {
          if (row._id.type === 'income') incPaise = row.totalPaise;
          else expPaise = row.totalPaise;
        }
      }
      monthlyTrend.push({
        year: y,
        month: m,
        label,
        income: toRupees(incPaise),
        expenses: toRupees(expPaise),
        savings: toRupees(incPaise - expPaise),
      });

      const locPoint = { year: y, month: m, label, Indore: 0, Village: 0, Other: 0 };
      for (const row of locationSixMonthAgg) {
        if (row._id.year === y && row._id.month === m && LOCATIONS.includes(row._id.location)) {
          locPoint[row._id.location] = toRupees(row.totalPaise);
        }
      }
      locationMonthlyComparison.push(locPoint);
    }

    // Daily trend map
    const dailyMap = new Map();
    for (const row of dailyTrendAgg) {
      const key = row._id.day;
      if (!dailyMap.has(key)) {
        dailyMap.set(key, {
          date: key,
          label: formatDisplayFromKey(key).slice(0, 5), // DD-MM
          displayDate: formatDisplayFromKey(key),
          income: 0,
          expenses: 0,
        });
      }
      const item = dailyMap.get(key);
      if (row._id.type === 'income') item.income = toRupees(row.totalPaise);
      else item.expenses = toRupees(row.totalPaise);
    }
    const dailyTrend = Array.from(dailyMap.values());

    // Budget snapshot for current month
    const curCatSpendMap = new Map(
      currentMonthCategorySpend.map((c) => [String(c._id), c.totalPaise])
    );
    const budgetAlerts = currentBudgets.map((b) => {
      const spentPaise =
        b.scope === 'total'
          ? currentMonthSummary.expensePaise
          : curCatSpendMap.get(String(b.category?._id)) || 0;
      const pct = calcPercent(spentPaise, b.amountPaise);
      return {
        _id: b._id,
        name: b.scope === 'total' ? 'Total Monthly Budget' : b.category?.name || 'Category',
        scope: b.scope,
        limit: toRupees(b.amountPaise),
        spent: toRupees(spentPaise),
        remaining: toRupees(b.amountPaise - spentPaise),
        percentage: pct,
        status:
          pct >= 100
            ? 'exceeded'
            : pct >= (b.alertThreshold || 80)
            ? 'warning'
            : 'ok',
      };
    });

    res.json({
      success: true,
      summary: {
        totalIncome: summary.totalIncome,
        totalExpenses: summary.totalExpenses,
        totalSavings: summary.totalSavings,
        savingsPercentage: summary.savingsPercentage,
        transactionCount: summary.transactionCount,
        incomeCount: summary.incomeCount,
        expenseCount: summary.expenseCount,
        monthlyAverageExpenses,
        allTimeMonthlyAverageExpenses,
      },
      monthComparison: {
        currentMonth: {
          month: nowParts.month,
          year: nowParts.year,
          label: `${MONTH_NAMES[nowParts.month - 1]} ${nowParts.year}`,
          totalIncome: currentMonthSummary.totalIncome,
          totalExpenses: currentMonthSummary.totalExpenses,
          totalSavings: currentMonthSummary.totalSavings,
          savingsPercentage: currentMonthSummary.savingsPercentage,
          transactionCount: currentMonthSummary.transactionCount,
        },
        previousMonth: {
          month: prevMonthNum,
          year: prevYearNum,
          label: `${MONTH_NAMES[prevMonthNum - 1]} ${prevYearNum}`,
          totalIncome: previousMonthSummary.totalIncome,
          totalExpenses: previousMonthSummary.totalExpenses,
          totalSavings: previousMonthSummary.totalSavings,
          savingsPercentage: previousMonthSummary.savingsPercentage,
          transactionCount: previousMonthSummary.transactionCount,
        },
        deltas: {
          incomeChangePct: pctDelta(
            currentMonthSummary.incomePaise,
            previousMonthSummary.incomePaise
          ),
          expenseChangePct: pctDelta(
            currentMonthSummary.expensePaise,
            previousMonthSummary.expensePaise
          ),
          savingsChangePct: pctDelta(
            currentMonthSummary.savingsPaise,
            previousMonthSummary.savingsPaise
          ),
        },
      },
      insights: {
        highestExpenseCategory,
        highestSpendingDay,
      },
      charts: {
        monthlyTrend,
        dailyTrend,
        categoryBreakdown,
        locationBreakdown,
        locationMonthlyComparison,
      },
      recentTransactions,
      budgetAlerts: budgetAlerts.sort((a, b) => b.percentage - a.percentage).slice(0, 5),
      savingsGoals: savingsGoals.slice(0, 4),
    });
  } catch (err) {
    next(err);
  }
};

const getReportsData = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const nowParts = getISTParts(new Date());
    const year = Math.min(
      2100,
      Math.max(2000, parseInt(req.query.year, 10) || nowParts.year)
    );
    const { preset = 'this_month', startDate, endDate, location } = req.query;

    const match = buildMatch(userId, { preset, startDate, endDate, location });
    const yearStart = istStartOfDay(year, 1, 1);
    const yearEnd = istEndOfDay(year, 12, 31);
    const yearMatch = {
      user: userId,
      date: { $gte: yearStart, $lte: yearEnd },
      ...(location && LOCATIONS.includes(location) ? { location } : {}),
    };

    const [
      summaryAgg,
      yearlyMonthlyAgg,
      categoryExpenseAgg,
      categoryIncomeAgg,
      locationAgg,
      locationCategoryAgg,
      locationYearlyAgg,
      paymentMethodAgg,
      goals,
    ] = await Promise.all([
      Transaction.aggregate([
        { $match: match },
        {
          $group: {
            _id: '$type',
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
      ]),
      Transaction.aggregate([
        { $match: yearMatch },
        {
          $group: {
            _id: {
              month: { $month: { date: '$date', timezone: 'Asia/Kolkata' } },
              type: '$type',
            },
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
      ]),
      Transaction.aggregate([
        { $match: { ...match, type: 'expense' } },
        {
          $group: {
            _id: '$category',
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
        {
          $lookup: {
            from: 'categories',
            localField: '_id',
            foreignField: '_id',
            as: 'cat',
          },
        },
        { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
        { $sort: { totalPaise: -1 } },
      ]),
      Transaction.aggregate([
        { $match: { ...match, type: 'income' } },
        {
          $group: {
            _id: '$category',
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
        {
          $lookup: {
            from: 'categories',
            localField: '_id',
            foreignField: '_id',
            as: 'cat',
          },
        },
        { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
        { $sort: { totalPaise: -1 } },
      ]),
      Transaction.aggregate([
        { $match: match },
        {
          $group: {
            _id: { location: '$location', type: '$type' },
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
      ]),
      Transaction.aggregate([
        { $match: { ...match, type: 'expense' } },
        {
          $group: {
            _id: { location: '$location', category: '$category' },
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
        {
          $lookup: {
            from: 'categories',
            localField: '_id.category',
            foreignField: '_id',
            as: 'cat',
          },
        },
        { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
        { $sort: { totalPaise: -1 } },
      ]),
      Transaction.aggregate([
        {
          $match: {
            user: userId,
            type: 'expense',
            date: { $gte: yearStart, $lte: yearEnd },
          },
        },
        {
          $group: {
            _id: {
              month: { $month: { date: '$date', timezone: 'Asia/Kolkata' } },
              location: '$location',
            },
            totalPaise: { $sum: '$amountPaise' },
          },
        },
      ]),
      Transaction.aggregate([
        { $match: match },
        {
          $group: {
            _id: { paymentMethod: '$paymentMethod', type: '$type' },
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
      ]),
      SavingsGoal.find({ user: userId }).sort({ status: 1, createdAt: -1 }),
    ]);

    const summary = summarizeTypes(summaryAgg);

    // 12-month yearly report
    let yearIncPaise = 0;
    let yearExpPaise = 0;
    const monthlyReport = [];
    for (let m = 1; m <= 12; m += 1) {
      let incPaise = 0;
      let expPaise = 0;
      let count = 0;
      for (const r of yearlyMonthlyAgg) {
        if (r._id.month === m) {
          count += r.count;
          if (r._id.type === 'income') incPaise = r.totalPaise;
          else expPaise = r.totalPaise;
        }
      }
      yearIncPaise += incPaise;
      yearExpPaise += expPaise;
      const savPaise = incPaise - expPaise;
      monthlyReport.push({
        month: m,
        label: MONTH_NAMES[m - 1],
        income: toRupees(incPaise),
        expenses: toRupees(expPaise),
        savings: toRupees(savPaise),
        savingsPercentage: incPaise > 0 ? calcPercent(savPaise, incPaise) : 0,
        transactionCount: count,
      });
    }

    const categoryExpenseReport = categoryExpenseAgg.map((r) => ({
      categoryId: r._id,
      name: r.cat?.name || 'Uncategorized',
      color: r.cat?.color || '#64748b',
      icon: r.cat?.icon || 'Tag',
      amount: toRupees(r.totalPaise),
      count: r.count,
      percentage: calcPercent(r.totalPaise, summary.expensePaise),
    }));

    const categoryIncomeReport = categoryIncomeAgg.map((r) => ({
      categoryId: r._id,
      name: r.cat?.name || 'Uncategorized',
      color: r.cat?.color || '#10b981',
      icon: r.cat?.icon || 'Wallet',
      amount: toRupees(r.totalPaise),
      count: r.count,
      percentage: calcPercent(r.totalPaise, summary.incomePaise),
    }));

    // Location report
    const locMap = new Map();
    for (const loc of LOCATIONS) {
      locMap.set(loc, {
        location: loc,
        incomePaise: 0,
        expensePaise: 0,
        incomeCount: 0,
        expenseCount: 0,
        categories: [],
      });
    }
    for (const r of locationAgg) {
      const entry = locMap.get(r._id.location);
      if (!entry) continue;
      if (r._id.type === 'income') {
        entry.incomePaise += r.totalPaise;
        entry.incomeCount += r.count;
      } else {
        entry.expensePaise += r.totalPaise;
        entry.expenseCount += r.count;
      }
    }
    for (const r of locationCategoryAgg) {
      const entry = locMap.get(r._id.location);
      if (!entry) continue;
      entry.categories.push({
        name: r.cat?.name || 'Uncategorized',
        color: r.cat?.color || '#64748b',
        amount: toRupees(r.totalPaise),
        count: r.count,
        percentage: calcPercent(r.totalPaise, entry.expensePaise),
      });
    }

    const locationReport = LOCATIONS.map((loc) => {
      const e = locMap.get(loc);
      const savPaise = e.incomePaise - e.expensePaise;
      return {
        location: loc,
        income: toRupees(e.incomePaise),
        expenses: toRupees(e.expensePaise),
        savings: toRupees(savPaise),
        savingsPercentage:
          e.incomePaise > 0 ? calcPercent(savPaise, e.incomePaise) : 0,
        expenseSharePercentage: calcPercent(e.expensePaise, summary.expensePaise),
        incomeCount: e.incomeCount,
        expenseCount: e.expenseCount,
        categoryBreakdown: e.categories,
      };
    });

    const locationYearlyComparison = [];
    for (let m = 1; m <= 12; m += 1) {
      const row = { month: m, label: MONTH_NAMES[m - 1], Indore: 0, Village: 0, Other: 0 };
      for (const r of locationYearlyAgg) {
        if (r._id.month === m && LOCATIONS.includes(r._id.location)) {
          row[r._id.location] = toRupees(r.totalPaise);
        }
      }
      locationYearlyComparison.push(row);
    }

    // Payment method report
    const pmMap = new Map();
    for (const pm of PAYMENT_METHODS) {
      pmMap.set(pm, {
        paymentMethod: pm,
        incomePaise: 0,
        expensePaise: 0,
        count: 0,
      });
    }
    for (const r of paymentMethodAgg) {
      const entry = pmMap.get(r._id.paymentMethod);
      if (!entry) continue;
      entry.count += r.count;
      if (r._id.type === 'income') entry.incomePaise += r.totalPaise;
      else entry.expensePaise += r.totalPaise;
    }
    const paymentMethodReport = Array.from(pmMap.values()).map((pm) => ({
      paymentMethod: pm.paymentMethod,
      income: toRupees(pm.incomePaise),
      expenses: toRupees(pm.expensePaise),
      totalVolume: toRupees(pm.incomePaise + pm.expensePaise),
      count: pm.count,
      expensePercentage: calcPercent(pm.expensePaise, summary.expensePaise),
    }));

    // Savings goals summary
    const totalTargetPaise = goals.reduce((s, g) => s + g.targetAmountPaise, 0);
    const totalSavedPaise = goals.reduce((s, g) => s + g.currentAmountPaise, 0);

    res.json({
      success: true,
      year,
      summary: {
        totalIncome: summary.totalIncome,
        totalExpenses: summary.totalExpenses,
        totalSavings: summary.totalSavings,
        savingsPercentage: summary.savingsPercentage,
        incomeCount: summary.incomeCount,
        expenseCount: summary.expenseCount,
        transactionCount: summary.transactionCount,
      },
      yearlyTotals: {
        year,
        totalIncome: toRupees(yearIncPaise),
        totalExpenses: toRupees(yearExpPaise),
        totalSavings: toRupees(yearIncPaise - yearExpPaise),
        savingsPercentage:
          yearIncPaise > 0
            ? calcPercent(yearIncPaise - yearExpPaise, yearIncPaise)
            : 0,
      },
      monthlyReport,
      categoryExpenseReport,
      categoryIncomeReport,
      locationReport,
      locationYearlyComparison,
      paymentMethodReport,
      savingsReport: {
        netCashSavings: summary.totalSavings,
        savingsRate: summary.savingsPercentage,
        totalGoalTarget: toRupees(totalTargetPaise),
        totalGoalSaved: toRupees(totalSavedPaise),
        goalProgressPercentage: calcPercent(totalSavedPaise, totalTargetPaise),
        completedGoals: goals.filter((g) => g.status === 'completed').length,
        activeGoals: goals.filter((g) => g.status === 'active').length,
        goals,
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getDashboardData,
  getReportsData,
};
