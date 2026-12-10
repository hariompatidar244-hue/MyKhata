const LOCATIONS = ['Indore', 'Village', 'Other'];

const PAYMENT_METHODS = [
  'Cash',
  'UPI',
  'Bank Transfer',
  'Debit Card',
  'Credit Card',
  'Other',
];

const DEFAULT_INCOME_CATEGORIES = [
  { name: 'Salary', type: 'income', icon: 'Briefcase', color: '#10b981', isDefault: true },
  { name: 'Farming Income', type: 'income', icon: 'Sprout', color: '#16a34a', isDefault: true },
  { name: 'Business Income', type: 'income', icon: 'Store', color: '#059669', isDefault: true },
  { name: 'Interest Income', type: 'income', icon: 'Landmark', color: '#0d9488', isDefault: true },
  { name: 'Other Income', type: 'income', icon: 'Coins', color: '#14b8a6', isDefault: true },
];

const DEFAULT_EXPENSE_CATEGORIES = [
  { name: 'Food', type: 'expense', icon: 'Utensils', color: '#ef4444', isDefault: true },
  { name: 'Groceries', type: 'expense', icon: 'ShoppingBasket', color: '#f97316', isDefault: true },
  { name: 'Rent', type: 'expense', icon: 'Home', color: '#8b5cf6', isDefault: true },
  { name: 'Electricity', type: 'expense', icon: 'Zap', color: '#eab308', isDefault: true },
  { name: 'Mobile Recharge', type: 'expense', icon: 'Smartphone', color: '#06b6d4', isDefault: true },
  { name: 'Internet', type: 'expense', icon: 'Wifi', color: '#3b82f6', isDefault: true },
  { name: 'Transportation', type: 'expense', icon: 'Bus', color: '#6366f1', isDefault: true },
  { name: 'Petrol/Diesel', type: 'expense', icon: 'Fuel', color: '#ec4899', isDefault: true },
  { name: 'Shopping', type: 'expense', icon: 'ShoppingBag', color: '#d946ef', isDefault: true },
  { name: 'Healthcare', type: 'expense', icon: 'HeartPulse', color: '#e11d48', isDefault: true },
  { name: 'Education', type: 'expense', icon: 'GraduationCap', color: '#0284c7', isDefault: true },
  { name: 'Entertainment', type: 'expense', icon: 'Film', color: '#a855f7', isDefault: true },
  { name: 'Farming', type: 'expense', icon: 'Tractor', color: '#65a30d', isDefault: true },
  { name: 'Business', type: 'expense', icon: 'Building2', color: '#0f766e', isDefault: true },
  { name: 'Travel', type: 'expense', icon: 'Plane', color: '#0ea5e9', isDefault: true },
  { name: 'Personal', type: 'expense', icon: 'User', color: '#f43f5e', isDefault: true },
  { name: 'Other', type: 'expense', icon: 'MoreHorizontal', color: '#64748b', isDefault: true },
];

module.exports = {
  LOCATIONS,
  PAYMENT_METHODS,
  DEFAULT_INCOME_CATEGORIES,
  DEFAULT_EXPENSE_CATEGORIES,
};
