const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { LOCATIONS } = require('../utils/constants');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    defaultLocation: {
      type: String,
      enum: LOCATIONS,
      default: 'Indore',
    },
    settings: {
      currency: {
        type: String,
        enum: ['INR', 'USD', 'EUR', 'GBP'],
        default: 'INR',
      },
      dateFormat: {
        type: String,
        enum: ['DD-MM-YYYY', 'MM-DD-YYYY', 'YYYY-MM-DD'],
        default: 'DD-MM-YYYY',
      },
      timezone: {
        type: String,
        default: 'Asia/Kolkata',
      },
      theme: {
        type: String,
        enum: ['light', 'dark'],
        default: 'light',
      },
      budgetAlertThreshold: {
        type: Number,
        min: 50,
        max: 99,
        default: 80,
      },
    },
  },
  {
    timestamps: true,
  }
);

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    defaultLocation: this.defaultLocation,
    settings: this.settings,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

module.exports = mongoose.model('User', userSchema);
