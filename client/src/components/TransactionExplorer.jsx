import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Download,
  ArrowUpDown,
  Eye,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Wallet,
  Receipt,
  RotateCcw,
} from 'lucide-react';
import { transactionService } from '../services/transactionService';
import { useAuth } from '../context/AuthContext';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import { CategoryIcon } from './CategoryIcon';
import { DateFilterBar } from './DateFilterBar';
import { SkeletonTable } from './Skeleton';
import { EmptyState } from './EmptyState';
import { TransactionDetailsModal } from './TransactionDetailsModal';
import { ConfirmDialog } from './ConfirmDialog';
import { LOCATIONS, PAYMENT_METHODS } from '../utils/constants';
import {
  formatCurrency,
  formatDate,
  getErrorMessage,
  toInputDate,
} from '../utils/format';
import { exportTransactionsCSV } from '../utils/exportUtils';

export const TransactionExplorer = ({ mode = 'all' }) => {
  const { currency, dateFormat } = useAuth();
  const {
    categories,
    dataVersion,
    notifyDataChanged,
    openAddIncome,
    openAddExpense,
    openEditTransaction,
  } = useFinance();
  const { showToast } = useToast();

  const [typeFilter, setTypeFilter] = useState(mode === 'all' ? '' : mode);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [preset, setPreset] = useState('this_month');
  const [startDate, setStartDate] = useState(toInputDate());
  const [endDate, setEndDate] = useState(toInputDate());
  const [sortBy, setSortBy] = useState('date');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [transactions, setTransactions] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedTx, setSelectedTx] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setTypeFilter(mode === 'all' ? '' : mode);
    setCategoryFilter('');
    setPage(1);
  }, [mode]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const availableCategories = useMemo(() => {
    const effectiveType = mode !== 'all' ? mode : typeFilter;
    if (!effectiveType) return categories;
    return categories.filter((c) => c.type === effectiveType);
  }, [categories, mode, typeFilter]);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page,
        limit: 15,
        sortBy,
        sortOrder,
        preset,
      };
      const effectiveType = mode !== 'all' ? mode : typeFilter;
      if (effectiveType) params.type = effectiveType;
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (categoryFilter) params.category = categoryFilter;
      if (locationFilter) params.location = locationFilter;
      if (paymentFilter) params.paymentMethod = paymentFilter;
      if (preset === 'custom') {
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;
      }

      const res = await transactionService.getAll(params);
      setTransactions(res.transactions || []);
      setPagination(res.pagination || { page: 1, total: 0, totalPages: 1 });
      setSummary(res.summary || null);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load transactions.'));
    } finally {
      setLoading(false);
    }
  }, [
    page,
    sortBy,
    sortOrder,
    preset,
    mode,
    typeFilter,
    debouncedSearch,
    categoryFilter,
    locationFilter,
    paymentFilter,
    startDate,
    endDate,
  ]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions, dataVersion]);

  const handleResetFilters = () => {
    if (mode === 'all') setTypeFilter('');
    setSearch('');
    setCategoryFilter('');
    setLocationFilter('');
    setPaymentFilter('');
    setPreset('this_month');
    setSortBy('date');
    setSortOrder('desc');
    setPage(1);
  };

  const handleSortToggle = (field) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
    setPage(1);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await transactionService.remove(deleteTarget._id);
      showToast('Transaction deleted successfully.', 'success');
      setDeleteTarget(null);
      notifyDataChanged();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCSV = async () => {
    try {
      const params = { limit: 'all', sortBy, sortOrder, preset };
      const effectiveType = mode !== 'all' ? mode : typeFilter;
      if (effectiveType) params.type = effectiveType;
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (categoryFilter) params.category = categoryFilter;
      if (locationFilter) params.location = locationFilter;
      if (paymentFilter) params.paymentMethod = paymentFilter;
      if (preset === 'custom') {
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;
      }
      const res = await transactionService.getAll(params);
      exportTransactionsCSV(
        res.transactions || [],
        dateFormat,
        `mykhata-${mode}-transactions.csv`
      );
      showToast('CSV exported successfully.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Export failed.'), 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {mode === 'income'
              ? 'Income Management'
              : mode === 'expense'
              ? 'Expense Management'
              : 'All Transactions'}
          </h3>
          <p className="text-xs text-slate-500">
            {mode === 'income'
              ? 'Track salary, farming, business, and other income sources'
              : mode === 'expense'
              ? 'Monitor expenses across Indore, Village, and Other locations'
              : 'Unified ledger of all income and expense transactions'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleExportCSV} className="btn-secondary text-xs">
            <Download className="w-4 h-4" /> Export CSV
          </button>
          {mode !== 'expense' && (
            <button
              type="button"
              onClick={() => openAddIncome(mode === 'income')}
              className="btn-primary text-xs"
            >
              <Plus className="w-4 h-4" /> Add Income
            </button>
          )}
          {mode !== 'income' && (
            <button
              type="button"
              onClick={() => openAddExpense(mode === 'expense')}
              className="btn-danger text-xs"
            >
              <Plus className="w-4 h-4" /> Add Expense
            </button>
          )}
        </div>
      </div>

      {/* Summary Strip */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {mode !== 'expense' && (
            <div className="card p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Total Income (Filtered)</p>
                <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                  {formatCurrency(summary.totalIncome, currency)}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
          )}

          {mode !== 'income' && (
            <div className="card p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Total Expenses (Filtered)</p>
                <p className="text-lg font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                  {formatCurrency(summary.totalExpenses, currency)}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600">
                <TrendingDown className="w-5 h-5" />
              </div>
            </div>
          )}

          {mode === 'all' && (
            <div className="card p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Net Savings (Filtered)</p>
                <p
                  className={`text-lg font-bold mt-0.5 ${
                    summary.netSavings >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {formatCurrency(summary.netSavings, currency)}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600">
                <Wallet className="w-5 h-5" />
              </div>
            </div>
          )}

          {mode !== 'all' && (
            <div className="card p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Matching Entries</p>
                <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  {summary.totalCount}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600">
                <Receipt className="w-5 h-5" />
              </div>
            </div>
          )}

          {mode !== 'all' && (
            <div className="card p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Average Per Entry</p>
                <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  {formatCurrency(
                    summary.totalCount > 0
                      ? (mode === 'income' ? summary.totalIncome : summary.totalExpenses) /
                          summary.totalCount
                      : 0,
                    currency
                  )}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600">
                <Wallet className="w-5 h-5" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Date & Location Filter Bar */}
      <DateFilterBar
        preset={preset}
        onPresetChange={(v) => {
          setPreset(v);
          setPage(1);
        }}
        startDate={startDate}
        endDate={endDate}
        onStartDateChange={(v) => {
          setStartDate(v);
          setPage(1);
        }}
        onEndDateChange={(v) => {
          setEndDate(v);
          setPage(1);
        }}
        location={locationFilter}
        onLocationChange={(v) => {
          setLocationFilter(v);
          setPage(1);
        }}
        showAllPreset
      />

      {/* Search & Attribute Filters */}
      <div className="card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search description, notes, or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-10 !py-2 text-xs"
          />
        </div>

        {mode === 'all' && (
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setCategoryFilter('');
              setPage(1);
            }}
            className="input-field !py-2 text-xs"
          >
            <option value="">All Types</option>
            <option value="income">Income Only</option>
            <option value="expense">Expenses Only</option>
          </select>
        )}

        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="input-field !py-2 text-xs"
        >
          <option value="">
            {mode === 'income' ? 'All Income Sources' : 'All Categories'}
          </option>
          {availableCategories.map((c) => (
            <option key={c._id} value={c._id}>
              {c.name} {mode === 'all' ? `(${c.type})` : ''}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <select
            value={paymentFilter}
            onChange={(e) => {
              setPaymentFilter(e.target.value);
              setPage(1);
            }}
            className="input-field !py-2 text-xs flex-1"
          >
            <option value="">All Payment Methods</option>
            {PAYMENT_METHODS.map((pm) => (
              <option key={pm} value={pm}>
                {pm}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleResetFilters}
            title="Reset filters"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {error && (
        <div className="card p-4 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Transactions Table */}
      {loading ? (
        <SkeletonTable rows={8} />
      ) : transactions.length === 0 ? (
        <div className="card">
          <EmptyState
            title="No matching transactions"
            description="Try changing your date range or filters, or add a new record."
            action={
              <button type="button" onClick={handleResetFilters} className="btn-secondary text-xs">
                Reset Filters
              </button>
            }
          />
        </div>
      ) : (
        <div className="card overflow-hidden">
          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
            <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] font-semibold text-slate-500">
              <span>{pagination.total} transactions</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleSortToggle('date')}
                  className="inline-flex items-center gap-1"
                >
                  Date <ArrowUpDown className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSortToggle('amount')}
                  className="inline-flex items-center gap-1"
                >
                  Amount <ArrowUpDown className="w-3 h-3" />
                </button>
              </div>
            </div>
            {transactions.map((tx) => {
              const isIncome = tx.type === 'income';
              return (
                <div
                  key={tx._id}
                  onClick={() => setSelectedTx(tx)}
                  className="p-4 flex items-center justify-between gap-3 active:bg-slate-50 dark:active:bg-slate-800/50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{
                        backgroundColor:
                          tx.category?.color || (isIncome ? '#10b981' : '#ef4444'),
                      }}
                    >
                      <CategoryIcon name={tx.category?.icon} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                        {tx.description || tx.category?.name || 'Transaction'}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {tx.category?.name} · {tx.location} · {tx.paymentMethod}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {formatDate(tx.date, dateFormat)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 flex flex-col items-end gap-1">
                    <span
                      className={`text-sm font-bold ${
                        isIncome
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isIncome ? '+' : '-'} {formatCurrency(tx.amount, currency)}
                    </span>
                    <div
                      className="flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => openEditTransaction(tx)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600"
                        aria-label="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(tx)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                        aria-label="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => handleSortToggle('date')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      Date <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3.5 px-4">
                    {mode === 'income' ? 'Source' : 'Category'}
                  </th>
                  <th className="py-3.5 px-4">Description</th>
                  <th className="py-3.5 px-4">Location</th>
                  <th className="py-3.5 px-4">Method</th>
                  <th className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleSortToggle('amount')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white ml-auto"
                    >
                      Amount <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {transactions.map((tx) => {
                  const isIncome = tx.type === 'income';
                  return (
                    <tr
                      key={tx._id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs font-medium text-slate-600 dark:text-slate-300">
                        {formatDate(tx.date, dateFormat)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0"
                            style={{
                              backgroundColor:
                                tx.category?.color || (isIncome ? '#10b981' : '#ef4444'),
                            }}
                          >
                            <CategoryIcon name={tx.category?.icon} className="w-3.5 h-3.5" />
                          </span>
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-slate-100 text-xs sm:text-sm">
                              {tx.category?.name || 'Uncategorized'}
                            </p>
                            {mode === 'all' && (
                              <span
                                className={`text-[10px] font-semibold uppercase ${
                                  isIncome ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {tx.type}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 max-w-[220px]">
                        <p className="text-slate-800 dark:text-slate-200 truncate text-xs sm:text-sm">
                          {tx.description || '—'}
                        </p>
                        {tx.notes && (
                          <p className="text-[11px] text-slate-400 truncate">{tx.notes}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {tx.location}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300">
                        {tx.paymentMethod}
                      </td>
                      <td
                        className={`py-3.5 px-4 whitespace-nowrap text-right font-bold ${
                          isIncome
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {isIncome ? '+' : '-'} {formatCurrency(tx.amount, currency)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedTx(tx)}
                            title="View details"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditTransaction(tx)}
                            title="Edit"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/60"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(tx)}
                            title="Delete"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} records)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="btn-secondary !py-1.5 !px-2.5 text-xs"
                >
                  <ChevronLeft className="w-4 h-4" /> Prev
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="btn-secondary !py-1.5 !px-2.5 text-xs"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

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
        message={`Are you sure you want to delete this ${deleteTarget?.type} (${formatCurrency(
          deleteTarget?.amount,
          currency
        )})?`}
      />
    </div>
  );
};
