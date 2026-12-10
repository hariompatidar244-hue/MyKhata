const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Category = require('../models/Category');
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const SavingsGoal = require('../models/SavingsGoal');
const {
  DEFAULT_INCOME_CATEGORIES,
  DEFAULT_EXPENSE_CATEGORIES,
  LOCATIONS,
} = require('../utils/constants');

const signToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '30d',
  });
};

const getRegistrationStatus = async (_req, res, next) => {
  try {
    const userCount = await User.countDocuments();
    res.json({
      success: true,
      registrationOpen: userCount === 0,
    });
  } catch (err) {
    next(err);
  }
};

const register = async (req, res, next) => {
  try {
    const userCount = await User.countDocuments();
    if (userCount > 0) {
      return res.status(403).json({
        success: false,
        message:
          'Public registration is disabled. This is a single-user private application and an account already exists.',
      });
    }

    const { name, email, password, defaultLocation } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required.',
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    const location = LOCATIONS.includes(defaultLocation)
      ? defaultLocation
      : 'Indore';

    const user = await User.create({
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      password: String(password),
      defaultLocation: location,
    });

    // Seed default Income and Expense categories for the newly registered user
    const seedCategories = [
      ...DEFAULT_INCOME_CATEGORIES,
      ...DEFAULT_EXPENSE_CATEGORIES,
    ].map((cat) => ({
      ...cat,
      nameLower: cat.name.toLowerCase(),
      user: user._id,
    }));

    await Category.insertMany(seedCategories);

    const token = signToken(user._id);

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const user = await User.findOne({
      email: String(email).trim().toLowerCase(),
    }).select('+password');

    if (!user || !(await user.comparePassword(String(password)))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = signToken(user._id);

    res.json({
      success: true,
      message: 'Logged in successfully',
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
};

const getMe = async (req, res) => {
  res.json({
    success: true,
    user: req.user.toSafeJSON(),
  });
};

const updateProfile = async (req, res, next) => {
  try {
    const { name, email, defaultLocation, settings } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (name !== undefined) {
      if (String(name).trim().length < 2) {
        return res.status(400).json({
          success: false,
          message: 'Name must be at least 2 characters.',
        });
      }
      user.name = String(name).trim();
    }

    if (email !== undefined) {
      user.email = String(email).trim().toLowerCase();
    }

    if (defaultLocation !== undefined) {
      if (!LOCATIONS.includes(defaultLocation)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid default location.',
        });
      }
      user.defaultLocation = defaultLocation;
    }

    if (settings && typeof settings === 'object') {
      if (settings.currency) user.settings.currency = settings.currency;
      if (settings.dateFormat) user.settings.dateFormat = settings.dateFormat;
      if (settings.theme) user.settings.theme = settings.theme;
      if (settings.budgetAlertThreshold !== undefined) {
        const threshold = Number(settings.budgetAlertThreshold);
        if (threshold >= 50 && threshold <= 99) {
          user.settings.budgetAlertThreshold = threshold;
        }
      }
    }

    await user.save();

    res.json({
      success: true,
      message: 'Profile & settings updated',
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required.',
      });
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long.',
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user || !(await user.comparePassword(String(currentPassword)))) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    user.password = String(newPassword);
    await user.save();

    res.json({
      success: true,
      message: 'Password changed successfully.',
    });
  } catch (err) {
    next(err);
  }
};

const exportAllData = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const [categories, transactions, budgets, savingsGoals] = await Promise.all([
      Category.find({ user: userId }).sort({ type: 1, name: 1 }),
      Transaction.find({ user: userId })
        .populate('category', 'name type icon color')
        .sort({ date: -1 }),
      Budget.find({ user: userId })
        .populate('category', 'name type icon color')
        .sort({ year: -1, month: -1 }),
      SavingsGoal.find({ user: userId }).sort({ createdAt: -1 }),
    ]);

    res.json({
      success: true,
      exportedAt: new Date().toISOString(),
      user: req.user.toSafeJSON(),
      categories,
      transactions,
      budgets,
      savingsGoals,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getRegistrationStatus,
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
  exportAllData,
};
