/**
 * Financial math helpers using integer paise to prevent IEEE-754 floating-point drift.
 */

const toPaise = (amount, { allowZero = false } = {}) => {
  const num = typeof amount === 'string' ? Number(amount.trim()) : Number(amount);
  if (!Number.isFinite(num)) {
    throw new Error('Amount must be a valid finite number');
  }
  const paise = Math.round(num * 100);
  if (allowZero ? paise < 0 : paise <= 0) {
    throw new Error(
      allowZero ? 'Amount cannot be negative' : 'Amount must be greater than zero'
    );
  }
  return paise;
};

const toRupees = (paise) => {
  const safe = Number.isFinite(paise) ? paise : 0;
  return Number((safe / 100).toFixed(2));
};

const calcPercent = (partPaise, totalPaise) => {
  if (!totalPaise || totalPaise <= 0) return 0;
  return Number(((partPaise / totalPaise) * 100).toFixed(1));
};

const formatINR = (paise) => {
  const rupees = toRupees(paise);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: rupees % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
};

module.exports = {
  toPaise,
  toRupees,
  calcPercent,
  formatINR,
};
