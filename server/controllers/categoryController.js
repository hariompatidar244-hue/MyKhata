const mongoose = require('mongoose');
const Category = require('../models/Category');
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');

const getCategories = async (req, res, next) => {
  try {
    const filter = { user: req.user._id };
    if (req.query.type && ['income', 'expense'].includes(req.query.type)) {
      filter.type = req.query.type;
    }

    const categories = await Category.find(filter).sort({ type: 1, name: 1 }).lean();

    const [txCounts, budgetCounts] = await Promise.all([
      Transaction.aggregate([
        { $match: { user: req.user._id } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
      ]),
      Budget.aggregate([
        { $match: { user: req.user._id, category: { $ne: null } } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
      ]),
    ]);

    const txMap = new Map(txCounts.map((c) => [String(c._id), c.count]));
    const budgetMap = new Map(budgetCounts.map((c) => [String(c._id), c.count]));

    const enriched = categories.map((cat) => ({
      ...cat,
      transactionCount: txMap.get(String(cat._id)) || 0,
      budgetCount: budgetMap.get(String(cat._id)) || 0,
    }));

    res.json({
      success: true,
      categories: enriched,
    });
  } catch (err) {
    next(err);
  }
};

const createCategory = async (req, res, next) => {
  try {
    const { name, type, icon, color } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Category name is required.',
      });
    }

    if (!['income', 'expense'].includes(type)) {
      return res.status(400).json({
        success: false,
        message: 'Category type must be income or expense.',
      });
    }

    const category = await Category.create({
      user: req.user._id,
      name: String(name).trim(),
      type,
      icon: icon || (type === 'income' ? 'Wallet' : 'Tag'),
      color: color || (type === 'income' ? '#10b981' : '#ef4444'),
      isDefault: false,
    });

    res.status(201).json({
      success: true,
      message: 'Category created successfully.',
      category: {
        ...category.toObject(),
        transactionCount: 0,
        budgetCount: 0,
      },
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'A category with this name and type already exists.',
      });
    }
    next(err);
  }
};

const updateCategory = async (req, res, next) => {
  try {
    const category = await Category.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found.',
      });
    }

    const { name, icon, color, type } = req.body;

    if (type && type !== category.type) {
      const txCount = await Transaction.countDocuments({
        user: req.user._id,
        category: category._id,
      });
      if (txCount > 0) {
        return res.status(400).json({
          success: false,
          message: 'Cannot change type of a category that has existing transactions.',
        });
      }
      if (!['income', 'expense'].includes(type)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid category type.',
        });
      }
      category.type = type;
    }

    if (name !== undefined) category.name = String(name).trim();
    if (icon !== undefined) category.icon = String(icon).trim();
    if (color !== undefined) category.color = String(color).trim();

    await category.save();

    res.json({
      success: true,
      message: 'Category updated successfully.',
      category,
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'A category with this name and type already exists.',
      });
    }
    next(err);
  }
};

const deleteCategory = async (req, res, next) => {
  try {
    const category = await Category.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found.',
      });
    }

    const [txCount, budgetCount] = await Promise.all([
      Transaction.countDocuments({ user: req.user._id, category: category._id }),
      Budget.countDocuments({ user: req.user._id, category: category._id }),
    ]);

    if (txCount > 0 || budgetCount > 0) {
      const { reassignTo } = req.query;

      if (!reassignTo || !mongoose.Types.ObjectId.isValid(reassignTo)) {
        return res.status(409).json({
          success: false,
          inUse: true,
          transactionCount: txCount,
          budgetCount,
          message: `Cannot delete "${category.name}" directly because it is used by ${txCount} transaction(s) and ${budgetCount} budget(s). Please select a replacement category to reassign them first.`,
        });
      }

      if (String(reassignTo) === String(category._id)) {
        return res.status(400).json({
          success: false,
          message: 'Replacement category cannot be the same category.',
        });
      }

      const targetCategory = await Category.findOne({
        _id: reassignTo,
        user: req.user._id,
        type: category.type,
      });

      if (!targetCategory) {
        return res.status(400).json({
          success: false,
          message: `Replacement category must exist and have type "${category.type}".`,
        });
      }

      // Safely reassign transactions
      if (txCount > 0) {
        await Transaction.updateMany(
          { user: req.user._id, category: category._id },
          { $set: { category: targetCategory._id } }
        );
      }

      // Safely handle budgets (avoid unique index collision if target already has budget for same month/year)
      if (budgetCount > 0) {
        const oldBudgets = await Budget.find({
          user: req.user._id,
          category: category._id,
        });
        for (const oldBudget of oldBudgets) {
          const existingTargetBudget = await Budget.findOne({
            user: req.user._id,
            year: oldBudget.year,
            month: oldBudget.month,
            scope: 'category',
            category: targetCategory._id,
          });
          if (existingTargetBudget) {
            await Budget.deleteOne({ _id: oldBudget._id });
          } else {
            oldBudget.category = targetCategory._id;
            await oldBudget.save();
          }
        }
      }
    }

    await Category.deleteOne({ _id: category._id, user: req.user._id });

    res.json({
      success: true,
      message: `Category "${category.name}" deleted successfully.`,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
