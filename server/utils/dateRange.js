const IST_OFFSET_MS = 330 * 60 * 1000; // +05:30 (IST has no DST)

const getISTParts = (date = new Date()) => {
  const shifted = new Date(date.getTime() + IST_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1, // 1..12
    day: shifted.getUTCDate(),
    dayOfWeek: shifted.getUTCDay(), // 0=Sun..6=Sat
  };
};

const istStartOfDay = (year, month, day) =>
  new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0) - IST_OFFSET_MS);

const istEndOfDay = (year, month, day) =>
  new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999) - IST_OFFSET_MS);

const parseDateInput = (input, { endOfDay = false } = {}) => {
  if (!input) return null;
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    return input;
  }
  const str = String(input).trim();

  // YYYY-MM-DD
  let match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (match) {
    const [, y, m, d] = match.map(Number);
    return endOfDay
      ? istEndOfDay(y, m, d)
      : new Date(Date.UTC(y, m - 1, d, 12, 0, 0, 0) - IST_OFFSET_MS);
  }

  // DD-MM-YYYY
  match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(str);
  if (match) {
    const [, d, m, y] = match.map(Number);
    return endOfDay
      ? istEndOfDay(y, m, d)
      : new Date(Date.UTC(y, m - 1, d, 12, 0, 0, 0) - IST_OFFSET_MS);
  }

  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
};

const parseCustomBound = (str, isEnd) => {
  const s = String(str).trim();
  let match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (match) {
    const [, y, m, d] = match.map(Number);
    return isEnd ? istEndOfDay(y, m, d) : istStartOfDay(y, m, d);
  }
  match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(s);
  if (match) {
    const [, d, m, y] = match.map(Number);
    return isEnd ? istEndOfDay(y, m, d) : istStartOfDay(y, m, d);
  }
  const parsed = new Date(s);
  if (Number.isNaN(parsed.getTime())) return null;
  const parts = getISTParts(parsed);
  return isEnd
    ? istEndOfDay(parts.year, parts.month, parts.day)
    : istStartOfDay(parts.year, parts.month, parts.day);
};

const getMonthRangeIST = (year, month) => {
  const start = istStartOfDay(year, month, 1);
  // Day 0 of next month gives last day of current month
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const end = istEndOfDay(year, month, lastDay);
  return { start, end, lastDay };
};

const getISTDateRange = (preset = 'this_month', startDate, endDate) => {
  const nowParts = getISTParts(new Date());

  switch (preset) {
    case 'today': {
      return {
        start: istStartOfDay(nowParts.year, nowParts.month, nowParts.day),
        end: istEndOfDay(nowParts.year, nowParts.month, nowParts.day),
      };
    }
    case 'this_week': {
      // Monday as start of week
      const diffToMonday = nowParts.dayOfWeek === 0 ? 6 : nowParts.dayOfWeek - 1;
      const todayNoon = new Date(
        Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day, 12, 0, 0) - IST_OFFSET_MS
      );
      const mondayDate = new Date(todayNoon.getTime() - diffToMonday * 86400000);
      const sundayDate = new Date(mondayDate.getTime() + 6 * 86400000);
      const monParts = getISTParts(mondayDate);
      const sunParts = getISTParts(sundayDate);
      return {
        start: istStartOfDay(monParts.year, monParts.month, monParts.day),
        end: istEndOfDay(sunParts.year, sunParts.month, sunParts.day),
      };
    }
    case 'this_month': {
      const { start, end } = getMonthRangeIST(nowParts.year, nowParts.month);
      return { start, end };
    }
    case 'last_month': {
      let y = nowParts.year;
      let m = nowParts.month - 1;
      if (m === 0) {
        m = 12;
        y -= 1;
      }
      const { start, end } = getMonthRangeIST(y, m);
      return { start, end };
    }
    case 'this_year': {
      return {
        start: istStartOfDay(nowParts.year, 1, 1),
        end: istEndOfDay(nowParts.year, 12, 31),
      };
    }
    case 'custom': {
      const start = startDate ? parseCustomBound(startDate, false) : null;
      const end = endDate ? parseCustomBound(endDate, true) : null;
      return { start, end };
    }
    case 'all': {
      return { start: null, end: null };
    }
    default: {
      const { start, end } = getMonthRangeIST(nowParts.year, nowParts.month);
      return { start, end };
    }
  }
};

const formatISTKey = (date) => {
  const { year, month, day } = getISTParts(new Date(date));
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

const formatISTDisplay = (date) => {
  const { year, month, day } = getISTParts(new Date(date));
  return `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}-${year}`;
};

module.exports = {
  IST_OFFSET_MS,
  getISTParts,
  istStartOfDay,
  istEndOfDay,
  parseDateInput,
  getMonthRangeIST,
  getISTDateRange,
  formatISTKey,
  formatISTDisplay,
};
