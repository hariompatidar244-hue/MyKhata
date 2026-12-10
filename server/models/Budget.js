const mongoose = require('mongoose');
const { toRupees } = require('../utils/money');

const budgetSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    year: {
      type: Number,
      required: true,
      min: 2000,
      max: 2100,
    },
    scope: {
      type: String,
      enum: ['total', 'category'],
      required: true,
      default: 'category',
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
    },
    amountPaise: {
      type: Number,
      required: [true, 'Budget amount is required'],
      validate: {
        validator: (v) => Number.isInteger(v) && v > 0,
        message: 'Budget amount must be greater than zero',
      },
    },
    alertThreshold: {
      type: Number,
      min: 50,
      max: 99,
      default: 80,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.amount = toRupees(ret.amountPaise);
        return ret;
      },
    },
  }
);

budgetSchema.index(
  { user: 1, year: 1, month: 1, scope: 1, category: 1 },
  { unique: true }
);

module.exports = mongoose.model('Budget', budgetSchema);
