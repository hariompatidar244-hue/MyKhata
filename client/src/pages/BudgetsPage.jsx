import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Copy,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  Pencil,
  Trash2,
  PieChart,
  Loader2,
} from 'lucide-react';
import { budgetService } from '../services/budgetService';
import { useAuth } from '../context/AuthContext';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CategoryIcon } from '../components/CategoryIcon';
import { SkeletonCard } from '../components/Skeleton';
import { EmptyState } from '../components/EmptyState';
import { MONTH_NAMES } from '../utils/constants';
import { formatCurrency, getErrorMessage } from '../utils/format';

export const BudgetsPage = () => {
  const { currency, user } = useAuth();
  const { categories, dataVersion, notifyDataChanged } = useFinance();
  const { showToast } = useToast();

  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copying, setCopying] = useState(false);

  // Upsert Budget Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [scope, setScope] = useState('category');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [alertThreshold, setAlertThreshold] = useState(80);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories]
  );

  const fetchBudgets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await budgetService.getAll(month, year);
      setData(res);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load budgets.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [month, year, showToast]);

  useEffect(() => {
    fetchBudgets();
  }, [fetchBudgets, dataVersion]);

  const openTotalBudgetModal = () => {
    setScope('total');
    setSelectedCategory('');
    setAmount(data?.totalBudget ? String(data.totalBudget.amount) : '');
    setAlertThreshold(
      data?.totalBudget?.alertThreshold || user?.settings?.budgetAlertThreshold || 80
    );
    setFormError('');
    setModalOpen(true);
  };

  const openCategoryBudgetModal = (existing = null) => {
    setScope('category');
    if (existing) {
      setSelectedCategory(existing.category?._id || '');
      setAmount(String(existing.amount));
      setAlertThreshold(existing.alertThreshold || 80);
    } else {
      const existingIds = new Set(
        (data?.categoryBudgets || []).map((b) => b.category?._id)
      );
      const firstUnused = expenseCategories.find((c) => !existingIds.has(c._id));
      setSelectedCategory(firstUnused?._id || expenseCategories[0]?._id || '');
      setAmount('');
      setAlertThreshold(user?.settings?.budgetAlertThreshold || 80);
    }
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveBudget = async (e) => {
    e.preventDefault();
    setFormError('');
    const numAmt = Number(amount);
    if (!amount || !Number.isFinite(numAmt) || numAmt <= 0) {
      setFormError('Please enter a valid positive budget amount.');
      return;
    }
    if (scope === 'category' && !selectedCategory) {
      setFormError('Please select an expense category.');
      return;
    }

    setSaving(true);
    try {
      const res = await budgetService.upsert({
        month,
        year,
        scope,
        category: scope === 'category' ? selectedCategory : null,
        amount: numAmt,
        alertThreshold: Number(alertThreshold) || 80,
      });
      showToast(res.message || 'Budget saved.', 'success');
      setModalOpen(false);
      notifyDataChanged();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleCopyPrevious = async () => {
    setCopying(true);
    try {
      const res = await budgetService.copyPrevious(month, year);
      showToast(res.message, 'success');
      notifyDataChanged();
    } catch (err) {
      showToast(getErrorMessage(err), 'warning');
    } finally {
      setCopying(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await budgetService.remove(deleteTarget._id);
      showToast('Budget removed.', 'success');
      setDeleteTarget(null);
      notifyDataChanged();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const totalBudget = data?.totalBudget;
  const categoryBudgets = data?.categoryBudgets || [];
  const summary = data?.summary;

  return (
    <div className="space-y-6">
      {/* Header & Month/Year Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            Monthly Budgets
          </h3>
          <p className="text-xs text-slate-500">
            Control monthly spending limits and track category usage
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="input-field !w-auto !py-2 text-xs font-medium"
          >
            {MONTH_NAMES.map((mName, idx) => (
              <option key={mName} value={idx + 1}>
                {mName}
              </option>
            ))}
          </select>

          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="input-field !w-auto !py-2 text-xs font-medium"
          >
            {Array.from({ length: 7 }).map((_, i) => {
              const y = now.getFullYear() - 3 + i;
              return (
                <option key={y} value={y}>
                  {y}
                </option>
              );
            })}
          </select>

          <button
            type="button"
            onClick={handleCopyPrevious}
            disabled={copying}
            className="btn-secondary text-xs"
          >
            <Copy className="w-3.5 h-3.5" />
            {copying ? 'Copying...' : 'Copy Last Month'}
          </button>

          <button
            type="button"
            onClick={() => openCategoryBudgetModal()}
            className="btn-primary text-xs"
          >
            <Plus className="w-4 h-4" /> Add Category Budget
          </button>
        </div>
      </div>

      {/* Warning / Overspending Alert Banner */}
      {summary && (summary.exceededCount > 0 || summary.warningCount > 0) && (
        <div
          className={`card p-4 flex items-center gap-3 ${
            summary.exceededCount > 0
              ? 'border-rose-300 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
              : 'border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200'
          }`}
        >
          {summary.exceededCount > 0 ? (
            <XCircle className="w-5 h-5 shrink-0 text-rose-600" />
          ) : (
            <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600" />
          )}
          <div className="text-sm">
            <span className="font-semibold">Budget Alert: </span>
            {summary.exceededCount > 0 &&
              `${summary.exceededCount} budget(s) exceeded this month. `}
            {summary.warningCount > 0 &&
              `${summary.warningCount} budget(s) are nearing their limit.`}
          </div>
        </div>
      )}

      {/* Total Monthly Budget Card */}
      {loading ? (
        <SkeletonCard />
      ) : (
        <div className="card p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Overall Monthly Target — {MONTH_NAMES[month - 1]} {year}
              </span>
              <h4 className="text-xl font-bold text-slate-900 dark:text-white mt-1">
                Total Monthly Budget
              </h4>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openTotalBudgetModal}
                className="btn-secondary text-xs"
              >
                <Pencil className="w-3.5 h-3.5" />
                {totalBudget ? 'Edit Total Budget' : 'Set Total Budget'}
              </button>
              {totalBudget && (
                <button
                  type="button"
                  onClick={() => setDeleteTarget(totalBudget)}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {totalBudget ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <p className="text-xs text-slate-500">Budget Limit</p>
                  <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                    {formatCurrency(totalBudget.amount, currency)}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <p className="text-xs text-slate-500">Total Spent</p>
                  <p className="text-base font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                    {formatCurrency(totalBudget.spent, currency)}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <p className="text-xs text-slate-500">
                    {totalBudget.remaining >= 0 ? 'Remaining' : 'Overspent By'}
                  </p>
                  <p
                    className={`text-base font-bold mt-0.5 ${
                      totalBudget.remaining >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatCurrency(Math.abs(totalBudget.remaining), currency)}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <p className="text-xs text-slate-500">Usage</p>
                  <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                    {totalBudget.percentage}%
                  </p>
                </div>
              </div>

              <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    totalBudget.status === 'exceeded'
                      ? 'bg-rose-500'
                      : totalBudget.status === 'warning'
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, totalBudget.percentage)}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50">
              <div>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  No total monthly budget configured for {MONTH_NAMES[month - 1]} {year}.
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Spent so far this month:{' '}
                  <span className="font-semibold text-rose-600">
                    {formatCurrency(summary?.totalMonthExpenses || 0, currency)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={openTotalBudgetModal}
                className="btn-primary text-xs"
              >
                <Plus className="w-4 h-4" /> Set Monthly Limit
              </button>
            </div>
          )}
        </div>
      )}

      {/* Category Budgets Grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            Category-wise Budgets ({categoryBudgets.length})
          </h4>
          {summary && (
            <span className="text-xs text-slate-500">
              Total Allocated:{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {formatCurrency(summary.totalAllocatedCategoryBudgets, currency)}
              </strong>
            </span>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : categoryBudgets.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={PieChart}
              title="No category budgets yet"
              description="Set spending limits for Food, Groceries, Petrol/Diesel, and more to stay on track."
              action={
                <button
                  type="button"
                  onClick={() => openCategoryBudgetModal()}
                  className="btn-primary text-xs"
                >
                  <Plus className="w-4 h-4" /> Create Category Budget
                </button>
              }
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {categoryBudgets.map((b) => {
              const barColor =
                b.status === 'exceeded'
                  ? 'bg-rose-500'
                  : b.status === 'warning'
                  ? 'bg-amber-500'
                  : 'bg-emerald-500';
              return (
                <div key={b._id} className="card-hover p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: b.category?.color || '#64748b' }}
                      >
                        <CategoryIcon name={b.category?.icon} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h5 className="font-bold text-slate-900 dark:text-white truncate">
                          {b.category?.name || 'Category'}
                        </h5>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                            b.status === 'exceeded'
                              ? 'text-rose-600'
                              : b.status === 'warning'
                              ? 'text-amber-600'
                              : 'text-emerald-600'
                          }`}
                        >
                          {b.status === 'exceeded' ? (
                            <>
                              <XCircle className="w-3 h-3" /> Exceeded
                            </>
                          ) : b.status === 'warning' ? (
                            <>
                              <AlertTriangle className="w-3 h-3" /> Nearly Exceeded
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3 h-3" /> On Track
                            </>
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openCategoryBudgetModal(b)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/60"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(b)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500">
                        Spent:{' '}
                        <strong className="text-slate-900 dark:text-white">
                          {formatCurrency(b.spent, currency)}
                        </strong>
                      </span>
                      <span className="font-bold text-slate-700 dark:text-slate-200">
                        {b.percentage}%
                      </span>
                    </div>

                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                        style={{ width: `${Math.min(100, b.percentage)}%` }}
                      />
                    </div>

                    <div className="flex justify-between text-xs pt-1">
                      <span className="text-slate-500">
                        Budget: {formatCurrency(b.amount, currency)}
                      </span>
                      <span
                        className={`font-semibold ${
                          b.remaining >= 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {b.remaining >= 0
                          ? `Remaining: ${formatCurrency(b.remaining, currency)}`
                          : `Over by: ${formatCurrency(Math.abs(b.remaining), currency)}`}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Budget Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          scope === 'total'
            ? 'Total Monthly Budget'
            : 'Category Monthly Budget'
        }
        subtitle={`For ${MONTH_NAMES[month - 1]} ${year}`}
      >
        <form onSubmit={handleSaveBudget} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm">
              {formError}
            </div>
          )}

          {scope === 'category' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Expense Category *
              </label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="input-field"
                required
              >
                <option value="">Select category...</option>
                {expenseCategories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Budget Limit (₹) *
            </label>
            <input
              type="number"
              min="1"
              step="1"
              placeholder="e.g., 5000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="input-field font-semibold"
              required
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Warning Alert Threshold ({alertThreshold}%)
            </label>
            <input
              type="range"
              min="50"
              max="95"
              step="5"
              value={alertThreshold}
              onChange={(e) => setAlertThreshold(Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Notify when spending reaches {alertThreshold}% of this budget.
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-secondary"
              disabled={saving}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Budget
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Budget"
        message={`Remove the ${
          deleteTarget?.scope === 'total'
            ? 'Total Monthly'
            : deleteTarget?.category?.name || 'Category'
        } budget for ${MONTH_NAMES[month - 1]} ${year}?`}
      />
    </div>
  );
};
