import { useCallback, useEffect, useState } from 'react';
import {
  FileText,
  FileSpreadsheet,
  Printer,
  MapPin,
  CreditCard,
  Target,
  BarChart3,
  Tags,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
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
import { useToast } from '../context/ToastContext';
import { DateFilterBar } from '../components/DateFilterBar';
import { SkeletonChart, SkeletonTable } from '../components/Skeleton';
import {
  formatCompactCurrency,
  formatCurrency,
  getErrorMessage,
  toInputDate,
} from '../utils/format';
import { DATE_PRESETS, LOCATION_COLORS } from '../utils/constants';
import { exportReportCSV, exportReportPDF } from '../utils/exportUtils';

const TABS = [
  { id: 'overview', label: 'Overview & Yearly', icon: BarChart3 },
  { id: 'categories', label: 'Categories', icon: Tags },
  { id: 'locations', label: 'Location-wise', icon: MapPin },
  { id: 'payments', label: 'Payment Methods', icon: CreditCard },
  { id: 'savings', label: 'Savings Report', icon: Target },
];

export const ReportsPage = () => {
  const { currency } = useAuth();
  const { dataVersion } = useFinance();
  const { showToast } = useToast();

  const currentYear = new Date().getFullYear();
  const [preset, setPreset] = useState('this_month');
  const [startDate, setStartDate] = useState(toInputDate());
  const [endDate, setEndDate] = useState(toInputDate());
  const [location, setLocation] = useState('');
  const [year, setYear] = useState(currentYear);
  const [activeTab, setActiveTab] = useState('overview');

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = { preset, year };
      if (preset === 'custom') {
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;
      }
      if (location) params.location = location;
      const res = await analyticsService.getReports(params);
      setReport(res);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load reports.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [preset, year, startDate, endDate, location, showToast]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport, dataVersion]);

  const dateLabel =
    preset === 'custom'
      ? `${startDate || 'Start'} to ${endDate || 'End'}`
      : DATE_PRESETS.find((p) => p.value === preset)?.label || preset;

  const handleExportPDF = () => {
    if (!report) return;
    exportReportPDF({ report, dateLabel, year });
    showToast('PDF report downloaded.', 'success');
  };

  const handleExportCSV = () => {
    if (!report) return;
    exportReportCSV({ report, year });
    showToast('CSV report downloaded.', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header & Export Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            Reports & Analytics
          </h3>
          <p className="text-xs text-slate-500">
            Financial reports synchronized with your MongoDB ledger
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="input-field !w-auto !py-2 text-xs font-semibold"
            aria-label="Report Year"
          >
            {Array.from({ length: 7 }).map((_, i) => {
              const y = currentYear - 4 + i;
              return (
                <option key={y} value={y}>
                  Year: {y}
                </option>
              );
            })}
          </select>

          <button
            type="button"
            onClick={handleExportCSV}
            disabled={!report}
            className="btn-secondary text-xs"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" /> Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            disabled={!report}
            className="btn-secondary text-xs"
          >
            <FileText className="w-4 h-4 text-rose-600" /> Export PDF
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!report}
            className="btn-primary text-xs"
          >
            <Printer className="w-4 h-4" /> Print Report
          </button>
        </div>
      </div>

      {/* Print Header */}
      <div className="hidden print:block border-b pb-3 mb-4">
        <h1 className="text-2xl font-bold">MyKhata — Financial Report</h1>
        <p className="text-xs text-slate-600">
          Period: {dateLabel} | Location: {location || 'All'} | Yearly Breakdown: {year}
        </p>
      </div>

      <DateFilterBar
        preset={preset}
        onPresetChange={setPreset}
        startDate={startDate}
        endDate={endDate}
        onStartDateChange={setStartDate}
        onEndDateChange={setEndDate}
        location={location}
        onLocationChange={setLocation}
        showAllPreset
      />

      {/* Period Summary Strip */}
      {report?.summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card p-4">
            <p className="text-xs text-slate-500">Period Income</p>
            <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
              {formatCurrency(report.summary.totalIncome, currency)}
            </p>
            <p className="text-[11px] text-slate-400">{report.summary.incomeCount} entries</p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-slate-500">Period Expenses</p>
            <p className="text-lg font-bold text-rose-600 dark:text-rose-400 mt-0.5">
              {formatCurrency(report.summary.totalExpenses, currency)}
            </p>
            <p className="text-[11px] text-slate-400">{report.summary.expenseCount} entries</p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-slate-500">Net Savings</p>
            <p
              className={`text-lg font-bold mt-0.5 ${
                report.summary.totalSavings >= 0 ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {formatCurrency(report.summary.totalSavings, currency)}
            </p>
            <p className="text-[11px] text-slate-400">
              {report.summary.transactionCount} total tx
            </p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-slate-500">Savings Rate</p>
            <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              {report.summary.savingsPercentage}%
            </p>
            <p className="text-[11px] text-slate-400">
              {year} Net: {formatCurrency(report.yearlyTotals.totalSavings, currency)}
            </p>
          </div>
        </div>
      )}

      {/* Report Tabs */}
      <div className="flex flex-wrap gap-2 no-print">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                active
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {loading && !report ? (
        <div className="space-y-4">
          <SkeletonChart />
          <SkeletonTable rows={6} />
        </div>
      ) : report ? (
        <>
          {/* TAB 1: OVERVIEW & YEARLY */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {year} Yearly Income vs Expense Comparison
                    </h4>
                    <p className="text-xs text-slate-500">
                      Year Total Income: {formatCurrency(report.yearlyTotals.totalIncome, currency)} ·
                      Year Total Expenses: {formatCurrency(report.yearlyTotals.totalExpenses, currency)}
                    </p>
                  </div>
                </div>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.monthlyReport}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                      <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                      <YAxis
                        tick={{ fontSize: 11 }}
                        tickFormatter={(v) => formatCompactCurrency(v, currency)}
                      />
                      <Tooltip
                        formatter={(val) => formatCurrency(val, currency)}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey="income" name="Income" fill="#10b981" radius={[5, 5, 0, 0]} />
                      <Bar dataKey="expenses" name="Expenses" fill="#ef4444" radius={[5, 5, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="card overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Monthly Income & Expense Report ({year})
                  </h4>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/40 text-xs text-slate-500 uppercase">
                        <th className="py-3 px-4">Month</th>
                        <th className="py-3 px-4 text-right">Income</th>
                        <th className="py-3 px-4 text-right">Expenses</th>
                        <th className="py-3 px-4 text-right">Savings</th>
                        <th className="py-3 px-4 text-right">Savings %</th>
                        <th className="py-3 px-4 text-right">Transactions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {report.monthlyReport.map((m) => (
                        <tr key={m.month}>
                          <td className="py-3 px-4 font-semibold">{m.label}</td>
                          <td className="py-3 px-4 text-right text-emerald-600 font-medium">
                            {formatCurrency(m.income, currency)}
                          </td>
                          <td className="py-3 px-4 text-right text-rose-600 font-medium">
                            {formatCurrency(m.expenses, currency)}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-semibold ${
                              m.savings >= 0 ? 'text-slate-900 dark:text-white' : 'text-rose-600'
                            }`}
                          >
                            {formatCurrency(m.savings, currency)}
                          </td>
                          <td className="py-3 px-4 text-right text-slate-500">
                            {m.savingsPercentage}%
                          </td>
                          <td className="py-3 px-4 text-right text-slate-500">
                            {m.transactionCount}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CATEGORIES */}
          {activeTab === 'categories' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="card p-5 space-y-4">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Category-wise Expense Report
                </h4>
                {report.categoryExpenseReport.length === 0 ? (
                  <p className="text-sm text-slate-500 py-8 text-center">
                    No expenses in selected period.
                  </p>
                ) : (
                  <>
                    <div className="h-60">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={report.categoryExpenseReport}
                            dataKey="amount"
                            nameKey="name"
                            innerRadius={50}
                            outerRadius={85}
                            paddingAngle={2}
                          >
                            {report.categoryExpenseReport.map((c) => (
                              <Cell key={c.name} fill={c.color} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(val) => formatCurrency(val, currency)} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                      {report.categoryExpenseReport.map((c) => (
                        <div key={c.name} className="py-2.5 flex items-center justify-between">
                          <span className="flex items-center gap-2 font-medium">
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: c.color }}
                            />
                            {c.name}
                            <span className="text-xs text-slate-400">({c.count})</span>
                          </span>
                          <span className="font-semibold text-rose-600">
                            {formatCurrency(c.amount, currency)} ({c.percentage}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <div className="card p-5 space-y-4">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Income Source Report
                </h4>
                {report.categoryIncomeReport.length === 0 ? (
                  <p className="text-sm text-slate-500 py-8 text-center">
                    No income in selected period.
                  </p>
                ) : (
                  <>
                    <div className="h-60">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={report.categoryIncomeReport}
                            dataKey="amount"
                            nameKey="name"
                            innerRadius={50}
                            outerRadius={85}
                            paddingAngle={2}
                          >
                            {report.categoryIncomeReport.map((c) => (
                              <Cell key={c.name} fill={c.color} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(val) => formatCurrency(val, currency)} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                      {report.categoryIncomeReport.map((c) => (
                        <div key={c.name} className="py-2.5 flex items-center justify-between">
                          <span className="flex items-center gap-2 font-medium">
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: c.color }}
                            />
                            {c.name}
                            <span className="text-xs text-slate-400">({c.count})</span>
                          </span>
                          <span className="font-semibold text-emerald-600">
                            {formatCurrency(c.amount, currency)} ({c.percentage}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: LOCATION-WISE REPORT */}
          {activeTab === 'locations' && (
            <div className="space-y-6">
              <div className="card p-5">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
                  Monthly Location-wise Expense Comparison ({year})
                </h4>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.locationYearlyComparison}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                      <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                      <YAxis
                        tick={{ fontSize: 11 }}
                        tickFormatter={(v) => formatCompactCurrency(v, currency)}
                      />
                      <Tooltip formatter={(val) => formatCurrency(val, currency)} />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey="Indore" fill={LOCATION_COLORS.Indore} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Village" fill={LOCATION_COLORS.Village} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Other" fill={LOCATION_COLORS.Other} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {report.locationReport.map((loc) => (
                  <div key={loc.location} className="card p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h5 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: LOCATION_COLORS[loc.location] }}
                        />
                        {loc.location}
                      </h5>
                      <span className="text-xs font-semibold text-slate-500">
                        {loc.expenseSharePercentage}% of expenses
                      </span>
                    </div>

                    <div className="space-y-2 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Total Income</span>
                        <span className="font-bold text-emerald-600">
                          {formatCurrency(loc.income, currency)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Total Expenses</span>
                        <span className="font-bold text-rose-600">
                          {formatCurrency(loc.expenses, currency)}
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-slate-200 dark:border-slate-700 pt-2">
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          Net Savings
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {formatCurrency(loc.savings, currency)} ({loc.savingsPercentage}%)
                        </span>
                      </div>
                    </div>

                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                        Category Spending in {loc.location}
                      </p>
                      {loc.categoryBreakdown.length === 0 ? (
                        <p className="text-xs text-slate-400">No expenses in period.</p>
                      ) : (
                        <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                          {loc.categoryBreakdown.map((c) => (
                            <div key={c.name} className="flex items-center justify-between text-xs">
                              <span className="text-slate-700 dark:text-slate-300 truncate">
                                {c.name}
                              </span>
                              <span className="font-semibold">
                                {formatCurrency(c.amount, currency)} ({c.percentage}%)
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: PAYMENT METHODS */}
          {activeTab === 'payments' && (
            <div className="card overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Payment Method Report
                </h4>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/40 text-xs text-slate-500 uppercase">
                      <th className="py-3 px-4">Payment Method</th>
                      <th className="py-3 px-4 text-right">Income</th>
                      <th className="py-3 px-4 text-right">Expenses</th>
                      <th className="py-3 px-4 text-right">Total Volume</th>
                      <th className="py-3 px-4 text-right">Expense Share</th>
                      <th className="py-3 px-4 text-right">Transactions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {report.paymentMethodReport.map((pm) => (
                      <tr key={pm.paymentMethod}>
                        <td className="py-3 px-4 font-semibold">{pm.paymentMethod}</td>
                        <td className="py-3 px-4 text-right text-emerald-600 font-medium">
                          {formatCurrency(pm.income, currency)}
                        </td>
                        <td className="py-3 px-4 text-right text-rose-600 font-medium">
                          {formatCurrency(pm.expenses, currency)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold">
                          {formatCurrency(pm.totalVolume, currency)}
                        </td>
                        <td className="py-3 px-4 text-right text-slate-500">
                          {pm.expensePercentage}%
                        </td>
                        <td className="py-3 px-4 text-right text-slate-500">{pm.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: SAVINGS REPORT */}
          {activeTab === 'savings' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="card p-4">
                  <p className="text-xs text-slate-500">Net Cash Savings (Period)</p>
                  <p className="text-lg font-bold text-emerald-600 mt-0.5">
                    {formatCurrency(report.savingsReport.netCashSavings, currency)}
                  </p>
                </div>
                <div className="card p-4">
                  <p className="text-xs text-slate-500">Period Savings Rate</p>
                  <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    {report.savingsReport.savingsRate}%
                  </p>
                </div>
                <div className="card p-4">
                  <p className="text-xs text-slate-500">Saved in Goals</p>
                  <p className="text-lg font-bold text-emerald-600 mt-0.5">
                    {formatCurrency(report.savingsReport.totalGoalSaved, currency)}
                  </p>
                </div>
                <div className="card p-4">
                  <p className="text-xs text-slate-500">Goals Progress</p>
                  <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    {report.savingsReport.goalProgressPercentage}% (
                    {report.savingsReport.completedGoals} done / {report.savingsReport.activeGoals}{' '}
                    active)
                  </p>
                </div>
              </div>

              <div className="card overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Savings Goals Breakdown
                  </h4>
                </div>
                {report.savingsReport.goals.length === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-500">
                    No savings goals created yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800/40 text-xs text-slate-500 uppercase">
                          <th className="py-3 px-4">Goal</th>
                          <th className="py-3 px-4">Location</th>
                          <th className="py-3 px-4 text-right">Saved</th>
                          <th className="py-3 px-4 text-right">Target</th>
                          <th className="py-3 px-4 text-right">Progress</th>
                          <th className="py-3 px-4 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {report.savingsReport.goals.map((g) => (
                          <tr key={g._id}>
                            <td className="py-3 px-4 font-semibold">{g.name}</td>
                            <td className="py-3 px-4 text-slate-500">{g.location}</td>
                            <td className="py-3 px-4 text-right text-emerald-600 font-semibold">
                              {formatCurrency(g.currentAmount, currency)}
                            </td>
                            <td className="py-3 px-4 text-right">
                              {formatCurrency(g.targetAmount, currency)}
                            </td>
                            <td className="py-3 px-4 text-right font-semibold">
                              {g.progressPercentage}%
                            </td>
                            <td className="py-3 px-4 text-right">
                              <span
                                className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                                  g.status === 'completed'
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-amber-100 text-amber-700'
                                }`}
                              >
                                {g.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
};
