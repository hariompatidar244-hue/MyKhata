const CURRENCY_CONFIG = {
  INR: { locale: 'en-IN', currency: 'INR', symbol: '₹' },
  USD: { locale: 'en-US', currency: 'USD', symbol: '$' },
  EUR: { locale: 'de-DE', currency: 'EUR', symbol: '€' },
  GBP: { locale: 'en-GB', currency: 'GBP', symbol: '£' },
};

export const formatCurrency = (amount, currencyCode = 'INR') => {
  const num = Number(amount) || 0;
  const cfg = CURRENCY_CONFIG[currencyCode] || CURRENCY_CONFIG.INR;
  const hasDecimals = Math.round(num * 100) % 100 !== 0;

  return new Intl.NumberFormat(cfg.locale, {
    style: 'currency',
    currency: cfg.currency,
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(num);
};

export const formatCompactCurrency = (amount, currencyCode = 'INR') => {
  const num = Number(amount) || 0;
  const cfg = CURRENCY_CONFIG[currencyCode] || CURRENCY_CONFIG.INR;
  if (Math.abs(num) >= 10000000) {
    return `${cfg.symbol}${(num / 10000000).toFixed(2)}Cr`;
  }
  if (Math.abs(num) >= 100000) {
    return `${cfg.symbol}${(num / 100000).toFixed(2)}L`;
  }
  if (Math.abs(num) >= 1000) {
    return `${cfg.symbol}${(num / 1000).toFixed(1)}k`;
  }
  return formatCurrency(num, currencyCode);
};

export const getISTDateParts = (dateInput) => {
  if (!dateInput) return null;
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;

  // Format in Asia/Kolkata reliably
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);

  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  return { day: map.day, month: map.month, year: map.year };
};

export const formatDate = (dateInput, dateFormat = 'DD-MM-YYYY') => {
  const parts = getISTDateParts(dateInput);
  if (!parts) return '—';

  switch (dateFormat) {
    case 'MM-DD-YYYY':
      return `${parts.month}-${parts.day}-${parts.year}`;
    case 'YYYY-MM-DD':
      return `${parts.year}-${parts.month}-${parts.day}`;
    case 'DD-MM-YYYY':
    default:
      return `${parts.day}-${parts.month}-${parts.year}`;
  }
};

export const toInputDate = (dateInput = new Date()) => {
  const parts = getISTDateParts(dateInput);
  if (!parts) return '';
  return `${parts.year}-${parts.month}-${parts.day}`;
};

export const getErrorMessage = (err, fallback = 'Something went wrong. Please try again.') => {
  return (
    err?.response?.data?.message ||
    err?.message ||
    fallback
  );
};
