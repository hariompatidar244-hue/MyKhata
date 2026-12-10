const mongoose = require('mongoose');
const { LOCATIONS, PAYMENT_METHODS } = require('../utils/constants');
const { toRupees } = require('../utils/money');

const transactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['income', 'expense'],
      required: [true, 'Transaction type is required'],
    },
    amountPaise: {
      type: Number,
      required: [true, 'Amount is required'],
      validate: {
        validator: (v) => Number.isInteger(v) && v > 0,
        message: 'Amount must be a positive integer in paise',
      },
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category / Income source is required'],
    },
    date: {
      type: Date,
      required: [true, 'Date is required'],
    },
    location: {
      type: String,
      enum: {
        values: LOCATIONS,
        message: 'Location must be Indore, Village, or Other',
      },
      required: [true, 'Location is required'],
    },
    paymentMethod: {
      type: String,
      enum: {
        values: PAYMENT_METHODS,
        message: 'Invalid payment method',
      },
      required: [true, 'Payment method is required'],
      default: 'UPI',
    },
    description: {
      type: String,
      trim: true,
      maxlength: [200, 'Description cannot exceed 200 characters'],
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Notes cannot exceed 1000 characters'],
      default: '',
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

transactionSchema.index({ user: 1, date: -1 });
transactionSchema.index({ user: 1, type: 1, date: -1 });
transactionSchema.index({ user: 1, location: 1, date: -1 });
transactionSchema.index({ user: 1, category: 1, date: -1 });
transactionSchema.index({ user: 1, paymentMethod: 1, date: -1 });

module.exports = mongoose.model('Transaction', transactionSchema);
