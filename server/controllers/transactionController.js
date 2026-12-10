const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const Category = require('../models/Category');
const { LOCATIONS, PAYMENT_METHODS } = require('../utils/constants');
const { toPaise, toRupees, formatINR } = require('../utils/money');
const { getISTDateRange, parseDateInput } = require('../utils/dateRange');
const {
  createNotification,
  evaluateBudgetAlerts,
} = require('../utils/notificationHelper');

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildTransactionMatch = async (userId, query) => {
  const match = { user: userId };

  if (query.type && ['income', 'expense'].includes(query.type)) {
    match.type = query.type;
  }

  if (query.location && LOCATIONS.includes(query.location)) {
    match.location = query.location;
  }

  if (query.paymentMethod && PAYMENT_METHODS.includes(query.paymentMethod)) {
    match.paymentMethod = query.paymentMethod;
  }

  if (query.category && mongoose.Types.ObjectId.isValid(query.category)) {
    match.category = new mongoose.Types.ObjectId(query.category);
  }

  const preset = query.preset || (query.startDate || query.endDate ? 'custom' : 'all');
  if (preset !== 'all') {
    const { start, end } = getISTDateRange(preset, query.startDate, query.endDate);
    if (start || end) {
      match.date = {};
      if (start) match.date.$gte = start;
      if (end) match.date.$lte = end;
    }
  }

  if (query.search && String(query.search).trim()) {
    const regex = new RegExp(escapeRegex(String(query.search).trim()), 'i');
    const matchingCategories = await Category.find({
      user: userId,
      name: regex,
    }).select('_id');
    const catIds = matchingCategories.map((c) => c._id);

    match.$or = [
      { description: regex },
      { notes: regex },
      ...(catIds.length ? [{ category: { $in: catIds } }] : []),
    ];
  }

  return match;
};

const getTransactions = async (req, res, next) => {
  try {
    const match = await buildTransactionMatch(req.user._id, req.query);

    const sortBy = req.query.sortBy === 'amount' ? 'amountPaise' : 'date';
    const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;
    const sort = { [sortBy]: sortOrder, createdAt: -1 };

    const isAll = req.query.limit === 'all';
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = isAll
      ? 10000
      : Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 15));
    const skip = isAll ? 0 : (page - 1) * limit;

    const [transactions, totalCount, totalsAgg] = await Promise.all([
      Transaction.find(match)
        .populate('category', 'name type icon color')
        .sort(sort)
        .skip(skip)
        .limit(limit),
      Transaction.countDocuments(match),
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
    ]);

    let incomePaise = 0;
    let expensePaise = 0;
    let incomeCount = 0;
    let expenseCount = 0;

    for (const row of totalsAgg) {
      if (row._id === 'income') {
        incomePaise = row.totalPaise;
        incomeCount = row.count;
      } else if (row._id === 'expense') {
        expensePaise = row.totalPaise;
        expenseCount = row.count;
      }
    }

    res.json({
      success: true,
      transactions,
      pagination: {
        page,
        limit: isAll ? totalCount : limit,
        total: totalCount,
        totalPages: isAll ? 1 : Math.max(1, Math.ceil(totalCount / limit)),
      },
      summary: {
        totalIncome: toRupees(incomePaise),
        totalExpenses: toRupees(expensePaise),
        netSavings: toRupees(incomePaise - expensePaise),
        incomeCount,
        expenseCount,
        totalCount,
      },
    });
  } catch (err) {
    next(err);
  }
};

const getTransactionById = async (req, res, next) => {
  try {
    const transaction = await Transaction.findOne({
      _id: req.params.id,
      user: req.user._id,
    }).populate('category', 'name type icon color');

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found.',
      });
    }

    res.json({
      success: true,
      transaction,
    });
  } catch (err) {
    next(err);
  }
};

const createTransaction = async (req, res, next) => {
  try {
    const {
      type,
      amount,
      category: categoryId,
      date,
      location,
      paymentMethod,
      description,
      notes,
    } = req.body;

    if (!['income', 'expense'].includes(type)) {
      return res.status(400).json({
        success: false,
        message: 'Transaction type must be income or expense.',
      });
    }

    let amountPaise;
    try {
      amountPaise = toPaise(amount);
    } catch (e) {
      return res.status(400).json({ success: false, message: e.message });
    }

    if (!categoryId || !mongoose.Types.ObjectId.isValid(categoryId)) {
      return res.status(400).json({
        success: false,
        message: 'Please select a valid category.',
      });
    }

    const categoryDoc = await Category.findOne({
      _id: categoryId,
      user: req.user._id,
    });

    if (!categoryDoc) {
      return res.status(404).json({
        success: false,
        message: 'Selected category was not found.',
      });
    }

    if (categoryDoc.type !== type) {
      return res.status(400).json({
        success: false,
        message: `Category "${categoryDoc.name}" is for ${categoryDoc.type}, not ${type}.`,
      });
    }

    const parsedDate = date ? parseDateInput(date) : new Date();
    if (!parsedDate) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid date.',
      });
    }

    const txLocation = location || req.user.defaultLocation || 'Indore';
    if (!LOCATIONS.includes(txLocation)) {
      return res.status(400).json({
        success: false,
        message: 'Location must be Indore, Village, or Other.',
      });
    }

    const txPayment = paymentMethod || 'UPI';
    if (!PAYMENT_METHODS.includes(txPayment)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid payment method.',
      });
    }

    const transaction = await Transaction.create({
      user: req.user._id,
      type,
      amountPaise,
      category: categoryDoc._id,
      date: parsedDate,
      location: txLocation,
      paymentMethod: txPayment,
      description: description ? String(description).trim() : '',
      notes: notes ? String(notes).trim() : '',
    });

    await transaction.populate('category', 'name type icon color');

    // Notification for transaction added
    await createNotification({
      userId: req.user._id,
      type: type === 'income' ? 'income_added' : 'expense_added',
      title: type === 'income' ? 'Income Added' : 'Expense Added',
      message: `${formatINR(amountPaise)} ${type === 'income' ? 'from' : 'for'} ${categoryDoc.name} (${txLocation})`,
      severity: type === 'income' ? 'success' : 'info',
      meta: { transactionId: transaction._id },
    });

    let alerts = [];
    if (type === 'expense') {
      alerts = await evaluateBudgetAlerts({
        userId: req.user._id,
        categoryId: categoryDoc._id,
        date: parsedDate,
        defaultThreshold: req.user.settings?.budgetAlertThreshold || 80,
      });
    }

    res.status(201).json({
      success: true,
      message: `${type === 'income' ? 'Income' : 'Expense'} added successfully.`,
      transaction,
      alerts,
    });
  } catch (err) {
    next(err);
  }
};

const updateTransaction = async (req, res, next) => {
  try {
    const transaction = await Transaction.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found.',
      });
    }

    const {
      type,
      amount,
      category: categoryId,
      date,
      location,
      paymentMethod,
      description,
      notes,
    } = req.body;

    const targetType = type && ['income', 'expense'].includes(type) ? type : transaction.type;
    transaction.type = targetType;

    if (amount !== undefined) {
      try {
        transaction.amountPaise = toPaise(amount);
      } catch (e) {
        return res.status(400).json({ success: false, message: e.message });
      }
    }

    if (categoryId !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(categoryId)) {
        return res.status(400).json({ success: false, message: 'Invalid category.' });
      }
      const catDoc = await Category.findOne({ _id: categoryId, user: req.user._id });
      if (!catDoc) {
        return res.status(404).json({ success: false, message: 'Category not found.' });
      }
      if (catDoc.type !== targetType) {
        return res.status(400).json({
          success: false,
          message: `Category "${catDoc.name}" belongs to ${catDoc.type}.`,
        });
      }
      transaction.category = catDoc._id;
    } else {
      // Ensure existing category still matches targetType
      const existingCat = await Category.findById(transaction.category);
      if (existingCat && existingCat.type !== targetType) {
        return res.status(400).json({
          success: false,
          message: 'Please select a category matching the transaction type.',
        });
      }
    }

    if (date !== undefined) {
      const parsedDate = parseDateInput(date);
      if (!parsedDate) {
        return res.status(400).json({ success: false, message: 'Invalid date.' });
      }
      transaction.date = parsedDate;
    }

    if (location !== undefined) {
      if (!LOCATIONS.includes(location)) {
        return res.status(400).json({ success: false, message: 'Invalid location.' });
      }
      transaction.location = location;
    }

    if (paymentMethod !== undefined) {
      if (!PAYMENT_METHODS.includes(paymentMethod)) {
        return res.status(400).json({ success: false, message: 'Invalid payment method.' });
      }
      transaction.paymentMethod = paymentMethod;
    }

    if (description !== undefined) {
      transaction.description = String(description).trim();
    }
    if (notes !== undefined) {
      transaction.notes = String(notes).trim();
    }

    await transaction.save();
    await transaction.populate('category', 'name type icon color');

    let alerts = [];
    if (transaction.type === 'expense') {
      alerts = await evaluateBudgetAlerts({
        userId: req.user._id,
        categoryId: transaction.category._id,
        date: transaction.date,
        defaultThreshold: req.user.settings?.budgetAlertThreshold || 80,
      });
    }

    res.json({
      success: true,
      message: 'Transaction updated successfully.',
      transaction,
      alerts,
    });
  } catch (err) {
    next(err);
  }
};

const deleteTransaction = async (req, res, next) => {
  try {
    const transaction = await Transaction.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found.',
      });
    }

    res.json({
      success: true,
      message: 'Transaction deleted successfully.',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getTransactions,
  getTransactionById,
  createTransaction,
  updateTransaction,
  deleteTransaction,
};
