import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Percent,
  Receipt,
  Calculator,
  MapPin,
  Flame,
  CalendarDays,
  ArrowRight,
  Plus,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { analyticsService } from '../services/analyticsService';
import { useAuth } from '../context/AuthContext';
import { useFinance } from '../context/FinanceContext';
import { DateFilterBar } from '../components/DateFilterBar';
import { SkeletonCard, SkeletonChart, SkeletonTable } from '../components/Skeleton';
import { CategoryIcon } from '../components/CategoryIcon';
import { EmptyState } from '../components/EmptyState';
import { TransactionDetailsModal } from '../components/TransactionDetailsModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { transactionService } from '../services/transactionService';
import { useToast } from '../context/ToastContext';
import {
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  getErrorMessage,
  toInputDate,
} from '../utils/format';
import { LOCATION_COLORS } from '../utils/constants';

const ChartTooltip = ({ active, payload, label, currency }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg p-3 text-xs">
      {label && (
        <p className="font-semibold text-slate-800 dark:text-slate-100 mb-1.5">
          {label}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.name} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {formatCurrency(entry.value, currency)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const DashboardPage = () => {
  const { currency, dateFormat } = useAuth();
  const {
    dataVersion,
    notifyDataChanged,
    openAddIncome,
    openAddExpense,
    openEditTransaction,
  } = useFinance();
  const { showToast } = useToast();

  const [preset, setPreset] = useState('this_month');
  const [startDate, setStartDate] = useState(toInputDate());
  const [endDate, setEndDate] = useState(toInputDate());
  const [location, setLocation] = useState('');

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedTx, setSelectedTx] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { preset };
      if (preset === 'custom') {
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;
      }
      if (location) params.location = location;
      const res = await analyticsService.getDashboard(params);
      setData(res);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load dashboard data.'));
    } finally {
      setLoading(false);
    }
  }, [preset, startDate, endDate, location]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard, dataVersion]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await transactionService.remove(deleteTarget._id);
      showToast('Transaction deleted.', 'success');
      setDeleteTarget(null);
      notifyDataChanged();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const summary = data?.summary;
  const monthComp = data?.monthComparison;
  const insights = data?.insights;
  const charts = data?.charts;

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Quick Actions Bar (Prominent on Mobile & Desktop) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            Financial Overview
          </h3>
          <p className="text-xs text-slate-500">
            Track Indore, Village & Other cashflow in real time
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => openAddIncome()}
            className="btn-primary py-2.5 px-4 text-xs sm:text-sm font-semibold justify-center shadow-sm"
          >
            <Plus className="w-4 h-4" /> Add Income
          </button>
          <button
            type="button"
            onClick={() => openAddExpense()}
            className="btn-danger py-2.5 px-4 text-xs sm:text-sm font-semibold justify-center shadow-sm"
          >
            <Plus className="w-4 h-4" /> Add Expense
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <DateFilterBar
        preset={preset}
        onPresetChange={setPreset}
        startDate={startDate}
        endDate={endDate}
        onStartDateChange={setStartDate}
        onEndDateChange={setEndDate}
        location={location}
        onLocationChange={setLocation}
      />

      {error && (
        <div className="card p-4 border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/40 flex items-center justify-between gap-4">
          <p className="text-sm text-rose-700 dark:text-rose-300">{error}</p>
          <button type="button" onClick={fetchDashboard} className="btn-secondary text-xs">
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      )}

      {/* 6 Primary KPI Cards */}
      {loading && !data ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : summary ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
          <div className="card-hover p-4 sm:p-5">
            <div className="flex items-center justify-between mb-2 sm:mb-3">
              <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400">
                Total Income
              </span>
              <div className="p-1.5 sm:p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </div>
            <p className="text-base sm:text-xl font-bold text-emerald-600 dark:text-emerald-400 truncate">
              {formatCurrency(summary.totalIncome, currency)}
            </p>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-1">
              {summary.incomeCount} entr{summary.incomeCount === 1 ? 'y' : 'ies'}
            </p>
          </div>

          <div className="card-hover p-4 sm:p-5">
            <div className="flex items-center justify-between mb-2 sm:mb-3">
              <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400">
                Total Expenses
              </span>
              <div className="p-1.5 sm:p-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
                <TrendingDown className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </div>
            <p className="text-base sm:text-xl font-bold text-rose-600 dark:text-rose-400 truncate">
              {formatCurrency(summary.totalExpenses, currency)}
            </p>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-1">
              {summary.expenseCount} entr{summary.expenseCount === 1 ? 'y' : 'ies'}
            </p>
          </div>

          <div className="card-hover p-4 sm:p-5">
            <div className="flex items-center justify-between mb-2 sm:mb-3">
              <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400">
                Total Savings
              </span>
              <div className="p-1.5 sm:p-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400">
                <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </div>
            <p
              className={`text-base sm:text-xl font-bold truncate ${
                summary.totalSavings >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatCurrency(summary.totalSavings, currency)}
            </p>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-1">Net balance</p>
          </div>

          <div className="card-hover p-4 sm:p-5">
            <div className="flex items-center justify-between mb-2 sm:mb-3">
              <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400">
                Savings %
              </span>
              <div className="p-1.5 sm:p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                <Percent className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </div>
            <p
              className={`text-base sm:text-xl font-bold ${
                summary.savingsPercentage >= 0
                  ? 'text-slate-900 dark:text-white'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {summary.savingsPercentage}%
            </p>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-1">
              {summary.totalIncome > 0 ? 'Of income' : 'No income'}
            </p>
          </div>

          <div className="card-hover p-4 sm:p-5">
            <div className="flex items-center justify-between mb-2 sm:mb-3">
              <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400">
                Transactions
              </span>
              <div className="p-1.5 sm:p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                <Receipt className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </div>
            <p className="text-base sm:text-xl font-bold text-slate-900 dark:text-white">
              {summary.transactionCount}
            </p>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-1">In period</p>
          </div>

          <div className="card-hover p-4 sm:p-5">
            <div className="flex items-center justify-between mb-2 sm:mb-3">
              <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400">
                Monthly Avg
              </span>
              <div className="p-1.5 sm:p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                <Calculator className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </div>
            <p className="text-base sm:text-xl font-bold text-slate-900 dark:text-white truncate">
              {formatCurrency(summary.allTimeMonthlyAverageExpenses, currency)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Range avg: {formatCurrency(summary.monthlyAverageExpenses, currency)}
            </p>
          </div>
        </div>
      ) : null}

      {/* Current vs Previous Month + Highlights */}
      {monthComp && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="card p-5 lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Current vs Previous Month
                </h3>
                <p className="text-xs text-slate-500">
                  {monthComp.currentMonth.label} compared with {monthComp.previousMonth.label}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <p className="text-xs text-slate-500 mb-1">This Month Income</p>
                <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(monthComp.currentMonth.totalIncome, currency)}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Prev: {formatCurrency(monthComp.previousMonth.totalIncome, currency)}{' '}
                  <span
                    className={`font-semibold ${
                      monthComp.deltas.incomeChangePct >= 0
                        ? 'text-emerald-600'
                        : 'text-rose-600'
                    }`}
                  >
                    ({monthComp.deltas.incomeChangePct >= 0 ? '+' : ''}
                    {monthComp.deltas.incomeChangePct}%)
                  </span>
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <p className="text-xs text-slate-500 mb-1">This Month Expenses</p>
                <p className="text-lg font-bold text-rose-600 dark:text-rose-400">
                  {formatCurrency(monthComp.currentMonth.totalExpenses, currency)}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Prev: {formatCurrency(monthComp.previousMonth.totalExpenses, currency)}{' '}
                  <span
                    className={`font-semibold ${
                      monthComp.deltas.expenseChangePct <= 0
                        ? 'text-emerald-600'
                        : 'text-rose-600'
                    }`}
                  >
                    ({monthComp.deltas.expenseChangePct >= 0 ? '+' : ''}
                    {monthComp.deltas.expenseChangePct}%)
                  </span>
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <p className="text-xs text-slate-500 mb-1">This Month Savings</p>
                <p className="text-lg font-bold text-slate-900 dark:text-white">
                  {formatCurrency(monthComp.currentMonth.totalSavings, currency)}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Prev: {formatCurrency(monthComp.previousMonth.totalSavings, currency)} (
                  {monthComp.currentMonth.savingsPercentage}% saved)
                </p>
              </div>
            </div>
          </div>

          <div className="card p-5 flex flex-col justify-between gap-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Spending Highlights
            </h3>
            <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/50">
              <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-400">
                <Flame className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Highest Expense Category
                </p>
                {insights?.highestExpenseCategory ? (
                  <>
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {insights.highestExpenseCategory.name}
                    </p>
                    <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                      {formatCurrency(insights.highestExpenseCategory.amount, currency)} (
                      {insights.highestExpenseCategory.percentage}%)
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-slate-500 mt-0.5">No expenses yet</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/50">
              <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-600 dark:text-amber-400">
                <CalendarDays className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Highest Spending Day
                </p>
                {insights?.highestSpendingDay ? (
                  <>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {insights.highestSpendingDay.displayDate}
                    </p>
                    <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                      {formatCurrency(insights.highestSpendingDay.amount, currency)} across{' '}
                      {insights.highestSpendingDay.count} tx
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-slate-500 mt-0.5">No expenses yet</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Charts Row 1: Income vs Expense & Monthly Spending Trend */}
      {loading && !data ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SkeletonChart />
          <SkeletonChart />
        </div>
      ) : charts ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card p-5">
            <div className="mb-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Income vs Expense (Last 6 Months)
              </h3>
              <p className="text-xs text-slate-500">Monthly cash inflow and outflow</p>
            </div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.monthlyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) => formatCompactCurrency(v, currency)}
                  />
                  <Tooltip content={<ChartTooltip currency={currency} />} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="income" name="Income" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#ef4444" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card p-5">
            <div className="mb-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Monthly Spending & Savings Trend
              </h3>
              <p className="text-xs text-slate-500">6-month expense & net savings trajectory</p>
            </div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={charts.monthlyTrend}>
                  <defs>
                    <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="savGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) => formatCompactCurrency(v, currency)}
                  />
                  <Tooltip content={<ChartTooltip currency={currency} />} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Area
                    type="monotone"
                    dataKey="expenses"
                    name="Expenses"
                    stroke="#ef4444"
                    strokeWidth={2.5}
                    fill="url(#expGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="savings"
                    name="Savings"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    fill="url(#savGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : null}

      {/* Charts Row 2: Category-wise Expense & Location-wise Financial Tracking */}
      {charts && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Category Breakdown */}
          <div className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Category-wise Expenses
                </h3>
                <p className="text-xs text-slate-500">Top spending categories in period</p>
              </div>
              <Link
                to="/expenses"
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
              >
                View all <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {charts.categoryBreakdown.length === 0 ? (
              <EmptyState
                title="No expense data"
                description="Add an expense to see your category breakdown."
                action={
                  <button
                    type="button"
                    onClick={() => openAddExpense()}
                    className="btn-danger text-xs"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Expense
                  </button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={charts.categoryBreakdown.slice(0, 7)}
                        dataKey="amount"
                        nameKey="name"
                        innerRadius={50}
                        outerRadius={82}
                        paddingAngle={3}
                      >
                        {charts.categoryBreakdown.slice(0, 7).map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<ChartTooltip currency={currency} />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                  {charts.categoryBreakdown.slice(0, 6).map((cat) => (
                    <div key={cat.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200 truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: cat.color }}
                          />
                          {cat.name}
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white shrink-0">
                          {formatCurrency(cat.amount, currency)} ({cat.percentage}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, cat.percentage)}%`,
                            backgroundColor: cat.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Location-wise Expense & Monthly Comparison */}
          <div className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Location-wise Spending Comparison
                </h3>
                <p className="text-xs text-slate-500">
                  Indore vs Village vs Other monthly expenses
                </p>
              </div>
              <Link
                to="/reports"
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
              >
                Full report <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.locationMonthlyComparison}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) => formatCompactCurrency(v, currency)}
                  />
                  <Tooltip content={<ChartTooltip currency={currency} />} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="Indore"
                    name="Indore"
                    fill={LOCATION_COLORS.Indore}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="Village"
                    name="Village"
                    fill={LOCATION_COLORS.Village}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="Other"
                    name="Other"
                    fill={LOCATION_COLORS.Other}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Location-wise Financial Summary Cards (Indore / Village / Other) */}
      {charts?.locationBreakdown && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emerald-600" />
              Location-wise Financial Summary
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {charts.locationBreakdown.map((loc) => (
              <div key={loc.location} className="card-hover p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: LOCATION_COLORS[loc.location] }}
                    />
                    <h4 className="font-bold text-slate-900 dark:text-white">
                      {loc.location}
                    </h4>
                  </div>
                  <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {loc.transactionCount} tx
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <div>
                    <p className="text-[11px] text-slate-500">Income</p>
                    <p className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {formatCurrency(loc.income, currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Expenses</p>
                    <p className="text-xs sm:text-sm font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                      {formatCurrency(loc.expenses, currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Savings</p>
                    <p
                      className={`text-xs sm:text-sm font-bold mt-0.5 ${
                        loc.savings >= 0
                          ? 'text-slate-900 dark:text-white'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {formatCurrency(loc.savings, currency)}
                    </p>
                  </div>
                </div>

                {loc.topCategories.length > 0 ? (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Top Expense Categories
                    </p>
                    {loc.topCategories.slice(0, 3).map((c) => (
                      <div
                        key={c.name}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="text-slate-600 dark:text-slate-300 truncate">
                          {c.name}
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {formatCurrency(c.amount, currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">No expenses recorded in {loc.location}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom Row: Recent Transactions + Budgets & Savings Goals */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Transactions */}
        <div className="lg:col-span-2">
          {loading && !data ? (
            <SkeletonTable rows={5} />
          ) : (
            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Recent Transactions
                  </h3>
                  <p className="text-xs text-slate-500">Latest activity in selected period</p>
                </div>
                <Link
                  to="/transactions"
                  className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                >
                  All transactions <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {!data?.recentTransactions?.length ? (
                <EmptyState
                  title="No transactions yet"
                  description="Record your first income or expense to start tracking."
                  action={
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => openAddIncome()}
                        className="btn-primary text-xs"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Income
                      </button>
                      <button
                        type="button"
                        onClick={() => openAddExpense()}
                        className="btn-danger text-xs"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Expense
                      </button>
                    </div>
                  }
                />
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.recentTransactions.map((tx) => {
                    const isIncome = tx.type === 'income';
                    return (
                      <div
                        key={tx._id}
                        onClick={() => setSelectedTx(tx)}
                        className="py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/40 -mx-2 px-2 rounded-xl transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                            style={{
                              backgroundColor:
                                tx.category?.color || (isIncome ? '#10b981' : '#ef4444'),
                            }}
                          >
                            <CategoryIcon name={tx.category?.icon} className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {tx.description || tx.category?.name || 'Transaction'}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              {tx.category?.name} · {tx.location} · {tx.paymentMethod} ·{' '}
                              {formatDate(tx.date, dateFormat)}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`text-sm font-bold shrink-0 ${
                            isIncome
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isIncome ? '+' : '-'}
                          {formatCurrency(tx.amount, currency)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Budget & Savings Snapshot */}
        <div className="space-y-6">
          <div className="card p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Monthly Budgets
              </h3>
              <Link
                to="/budgets"
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                Manage
              </Link>
            </div>
            {!data?.budgetAlerts?.length ? (
              <p className="text-xs text-slate-500 py-3">
                No monthly budgets set yet. Set budgets to get overspending alerts.
              </p>
            ) : (
              <div className="space-y-3">
                {data.budgetAlerts.map((b) => (
                  <div key={b._id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                        {b.name}
                      </span>
                      <span
                        className={`font-semibold ${
                          b.status === 'exceeded'
                            ? 'text-rose-600'
                            : b.status === 'warning'
                            ? 'text-amber-600'
                            : 'text-emerald-600'
                        }`}
                      >
                        {b.percentage}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          b.status === 'exceeded'
                            ? 'bg-rose-500'
                            : b.status === 'warning'
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.min(100, b.percentage)}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {formatCurrency(b.spent, currency)} of {formatCurrency(b.limit, currency)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Savings Goals
              </h3>
              <Link
                to="/savings"
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                Manage
              </Link>
            </div>
            {!data?.savingsGoals?.length ? (
              <p className="text-xs text-slate-500 py-3">
                No savings goals yet. Start tracking your targets!
              </p>
            ) : (
              <div className="space-y-3">
                {data.savingsGoals.map((g) => (
                  <div key={g._id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                        {g.name}
                      </span>
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {g.progressPercentage}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${Math.min(100, g.progressPercentage)}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {formatCurrency(g.currentAmount, currency)} /{' '}
                      {formatCurrency(g.targetAmount, currency)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <TransactionDetailsModal
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
        onEdit={(tx) => openEditTransaction(tx)}
        onDelete={(tx) => setDeleteTarget(tx)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Transaction"
        message={`Are you sure you want to delete this ${deleteTarget?.type} of ${formatCurrency(
          deleteTarget?.amount,
          currency
        )}?`}
      />
    </div>
  );
};
