const mongoose = require('mongoose');
const { LOCATIONS } = require('../utils/constants');
const { toRupees, calcPercent } = require('../utils/money');

const contributionSchema = new mongoose.Schema(
  {
    amountPaise: {
      type: Number,
      required: true,
      validate: {
        validator: (v) => Number.isInteger(v) && v > 0,
        message: 'Contribution amount must be positive',
      },
    },
    date: {
      type: Date,
      default: Date.now,
    },
    sourceLocation: {
      type: String,
      enum: LOCATIONS,
      default: 'Indore',
    },
    note: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        ret.amount = toRupees(ret.amountPaise);
        return ret;
      },
    },
  }
);

const savingsGoalSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Goal name is required'],
      trim: true,
      minlength: [2, 'Goal name must be at least 2 characters'],
      maxlength: [80, 'Goal name cannot exceed 80 characters'],
    },
    targetAmountPaise: {
      type: Number,
      required: [true, 'Target amount is required'],
      validate: {
        validator: (v) => Number.isInteger(v) && v > 0,
        message: 'Target amount must be greater than zero',
      },
    },
    currentAmountPaise: {
      type: Number,
      default: 0,
      validate: {
        validator: (v) => Number.isInteger(v) && v >= 0,
        message: 'Saved amount cannot be negative',
      },
    },
    targetDate: {
      type: Date,
      default: null,
    },
    location: {
      type: String,
      enum: LOCATIONS,
      default: 'Indore',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    status: {
      type: String,
      enum: ['active', 'completed'],
      default: 'active',
    },
    completedAt: {
      type: Date,
      default: null,
    },
    contributions: [contributionSchema],
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.targetAmount = toRupees(ret.targetAmountPaise);
        ret.currentAmount = toRupees(ret.currentAmountPaise);
        const remainingPaise = Math.max(0, ret.targetAmountPaise - ret.currentAmountPaise);
        ret.remainingAmount = toRupees(remainingPaise);
        ret.progressPercentage = Math.min(
          100,
          calcPercent(ret.currentAmountPaise, ret.targetAmountPaise)
        );
        return ret;
      },
    },
  }
);

savingsGoalSchema.pre('save', function (next) {
  if (this.currentAmountPaise >= this.targetAmountPaise) {
    this.status = 'completed';
    if (!this.completedAt) {
      this.completedAt = new Date();
    }
  } else {
    this.status = 'active';
    this.completedAt = null;
  }
  next();
});

module.exports = mongoose.model('SavingsGoal', savingsGoalSchema);
