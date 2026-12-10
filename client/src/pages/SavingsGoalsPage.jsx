import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Target,
  Trophy,
  IndianRupee,
  Calendar,
  Pencil,
  Trash2,
  History,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { savingsGoalService } from '../services/savingsGoalService';
import { useAuth } from '../context/AuthContext';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { SkeletonCard } from '../components/Skeleton';
import { EmptyState } from '../components/EmptyState';
import { LOCATIONS } from '../utils/constants';
import {
  formatCurrency,
  formatDate,
  getErrorMessage,
  toInputDate,
} from '../utils/format';

export const SavingsGoalsPage = () => {
  const { currency, dateFormat, user } = useAuth();
  const { dataVersion, notifyDataChanged } = useFinance();
  const { showToast } = useToast();

  const [goals, setGoals] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('all'); // 'all' | 'active' | 'completed'

  // Create / Edit Goal Modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [location, setLocation] = useState('Indore');
  const [notes, setNotes] = useState('');
  const [savingGoal, setSavingGoal] = useState(false);
  const [goalError, setGoalError] = useState('');

  // Add Money Modal
  const [contributeGoal, setContributeGoal] = useState(null);
  const [contribAmount, setContribAmount] = useState('');
  const [contribDate, setContribDate] = useState(toInputDate());
  const [contribLocation, setContribLocation] = useState('Indore');
  const [contribNote, setContribNote] = useState('');
  const [contributing, setContributing] = useState(false);
  const [contribError, setContribError] = useState('');

  // History & Delete Modals
  const [historyGoal, setHistoryGoal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchGoals = useCallback(async () => {
    setLoading(true);
    try {
      const res = await savingsGoalService.getAll();
      setGoals(res.goals || []);
      setSummary(res.summary || null);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load savings goals.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchGoals();
  }, [fetchGoals, dataVersion]);

  const openCreateGoal = () => {
    setEditingGoal(null);
    setName('');
    setTargetAmount('');
    setCurrentAmount('');
    setTargetDate('');
    setLocation(user?.defaultLocation || 'Indore');
    setNotes('');
    setGoalError('');
    setGoalModalOpen(true);
  };

  const openEditGoal = (g) => {
    setEditingGoal(g);
    setName(g.name);
    setTargetAmount(String(g.targetAmount));
    setCurrentAmount(String(g.currentAmount));
    setTargetDate(g.targetDate ? toInputDate(g.targetDate) : '');
    setLocation(g.location || 'Indore');
    setNotes(g.notes || '');
    setGoalError('');
    setGoalModalOpen(true);
  };

  const handleSaveGoal = async (e) => {
    e.preventDefault();
    setGoalError('');
    const tAmt = Number(targetAmount);
    if (!name.trim()) {
      setGoalError('Goal name is required.');
      return;
    }
    if (!targetAmount || !Number.isFinite(tAmt) || tAmt <= 0) {
      setGoalError('Target amount must be greater than zero.');
      return;
    }

    setSavingGoal(true);
    try {
      if (editingGoal) {
        await savingsGoalService.update(editingGoal._id, {
          name: name.trim(),
          targetAmount: tAmt,
          targetDate: targetDate || null,
          location,
          notes: notes.trim(),
        });
        showToast('Savings goal updated.', 'success');
      } else {
        await savingsGoalService.create({
          name: name.trim(),
          targetAmount: tAmt,
          currentAmount: currentAmount ? Number(currentAmount) : 0,
          targetDate: targetDate || null,
          location,
          notes: notes.trim(),
        });
        showToast('Savings goal created!', 'success');
      }
      setGoalModalOpen(false);
      notifyDataChanged();
    } catch (err) {
      setGoalError(getErrorMessage(err));
    } finally {
      setSavingGoal(false);
    }
  };

  const openContribute = (g) => {
    setContributeGoal(g);
    setContribAmount('');
    setContribDate(toInputDate());
    setContribLocation(g.location || user?.defaultLocation || 'Indore');
    setContribNote('');
    setContribError('');
  };

  const handleContribute = async (e) => {
    e.preventDefault();
    setContribError('');
    const amt = Number(contribAmount);
    if (!contribAmount || !Number.isFinite(amt) || amt <= 0) {
      setContribError('Please enter a valid positive amount.');
      return;
    }

    setContributing(true);
    try {
      const res = await savingsGoalService.contribute(contributeGoal._id, {
        amount: amt,
        date: contribDate,
        sourceLocation: contribLocation,
        note: contribNote.trim(),
      });
      showToast(res.message, 'success');
      if (res.goalAchieved) {
        showToast(
          `Congratulations! You completed "${contributeGoal.name}"!`,
          'success',
          'Goal Achieved'
        );
      }
      setContributeGoal(null);
      notifyDataChanged();
    } catch (err) {
      setContribError(getErrorMessage(err));
    } finally {
      setContributing(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await savingsGoalService.remove(deleteTarget._id);
      showToast('Savings goal deleted.', 'success');
      setDeleteTarget(null);
      notifyDataChanged();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const filteredGoals = goals.filter((g) => {
    if (filterStatus === 'all') return true;
    return g.status === filterStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            Savings & Financial Goals
          </h3>
          <p className="text-xs text-slate-500">
            Internal goal transfers are tracked separately and do not inflate your expenses
          </p>
        </div>
        <button type="button" onClick={openCreateGoal} className="btn-primary text-xs">
          <Plus className="w-4 h-4" /> New Savings Goal
        </button>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card p-4">
            <p className="text-xs text-slate-500">Total Target</p>
            <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              {formatCurrency(summary.totalTarget, currency)}
            </p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-slate-500">Total Saved</p>
            <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
              {formatCurrency(summary.totalSaved, currency)}
            </p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-slate-500">Active Goals</p>
            <p className="text-lg font-bold text-blue-600 dark:text-blue-400 mt-0.5">
              {summary.activeCount}
            </p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-slate-500">Completed Goals</p>
            <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
              {summary.completedCount}
            </p>
          </div>
        </div>
      )}

      {/* Status Tabs */}
      <div className="flex items-center gap-2">
        {[
          { key: 'all', label: `All (${goals.length})` },
          { key: 'active', label: `Pending (${summary?.activeCount || 0})` },
          { key: 'completed', label: `Completed (${summary?.completedCount || 0})` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilterStatus(tab.key)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              filterStatus === tab.key
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : filteredGoals.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Target}
            title="No savings goals found"
            description="Create a goal like Emergency Fund, Bike Purchase, or Business Capital."
            action={
              <button type="button" onClick={openCreateGoal} className="btn-primary text-xs">
                <Plus className="w-4 h-4" /> Create Goal
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredGoals.map((g) => {
            const isCompleted = g.status === 'completed';
            return (
              <div key={g._id} className="card-hover p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          isCompleted
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-600'
                            : 'bg-teal-50 dark:bg-teal-950/60 text-teal-600'
                        }`}
                      >
                        {isCompleted ? (
                          <Trophy className="w-5 h-5" />
                        ) : (
                          <Target className="w-5 h-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-bold text-slate-900 dark:text-white truncate">
                          {g.name}
                        </h4>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                              isCompleted
                                ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                                : 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {isCompleted ? (
                              <>
                                <CheckCircle2 className="w-3 h-3" /> Completed
                              </>
                            ) : (
                              'In Progress'
                            )}
                          </span>
                          <span className="text-[11px] text-slate-500">{g.location}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setHistoryGoal(g)}
                        title="Contribution history"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/60"
                      >
                        <History className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditGoal(g)}
                        title="Edit goal"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/60"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(g)}
                        title="Delete goal"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {g.notes && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                      {g.notes}
                    </p>
                  )}

                  <div className="space-y-2 pt-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500">
                        Saved:{' '}
                        <strong className="text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(g.currentAmount, currency)}
                        </strong>
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {g.progressPercentage}%
                      </span>
                    </div>

                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${Math.min(100, g.progressPercentage)}%` }}
                      />
                    </div>

                    <div className="flex justify-between text-xs text-slate-500">
                      <span>Target: {formatCurrency(g.targetAmount, currency)}</span>
                      <span>
                        {g.remainingAmount > 0
                          ? `Left: ${formatCurrency(g.remainingAmount, currency)}`
                          : 'Target reached!'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {g.targetDate
                      ? `Target: ${formatDate(g.targetDate, dateFormat)}`
                      : 'No target date'}
                  </span>
                  <button
                    type="button"
                    onClick={() => openContribute(g)}
                    className="btn-primary !py-1.5 !px-3 text-xs"
                  >
                    <IndianRupee className="w-3.5 h-3.5" /> Add Money
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Goal Modal */}
      <Modal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title={editingGoal ? 'Edit Savings Goal' : 'Create Savings Goal'}
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          {goalError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm">
              {goalError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Goal Name *
            </label>
            <input
              type="text"
              placeholder="e.g., Emergency Fund, Bike Purchase, Business Capital"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field"
              required
              autoFocus
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Target Amount (₹) *
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                placeholder="100000"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                className="input-field font-semibold"
                required
              />
            </div>

            {!editingGoal && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Initial Saved Amount (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0"
                  value={currentAmount}
                  onChange={(e) => setCurrentAmount(e.target.value)}
                  className="input-field"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Target Date
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Location Tag
              </label>
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="input-field"
              >
                {LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Notes
            </label>
            <textarea
              rows={2}
              placeholder="Purpose or plan for this goal..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="input-field resize-none"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setGoalModalOpen(false)}
              className="btn-secondary"
              disabled={savingGoal}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={savingGoal}>
              {savingGoal && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingGoal ? 'Update Goal' : 'Create Goal'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Contribution Modal */}
      <Modal
        open={Boolean(contributeGoal)}
        onClose={() => setContributeGoal(null)}
        title={`Add Money to "${contributeGoal?.name || ''}"`}
        subtitle="Counts as a savings transfer — not added as an expense"
      >
        <form onSubmit={handleContribute} className="space-y-4">
          {contribError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm">
              {contribError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Amount (₹) *
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                placeholder="5000"
                value={contribAmount}
                onChange={(e) => setContribAmount(e.target.value)}
                className="input-field font-semibold"
                required
                autoFocus
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Date *
              </label>
              <input
                type="date"
                value={contribDate}
                onChange={(e) => setContribDate(e.target.value)}
                className="input-field"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Source Location
            </label>
            <select
              value={contribLocation}
              onChange={(e) => setContribLocation(e.target.value)}
              className="input-field"
            >
              {LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Note (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g., Monthly transfer from Salary"
              value={contribNote}
              onChange={(e) => setContribNote(e.target.value)}
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setContributeGoal(null)}
              className="btn-secondary"
              disabled={contributing}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={contributing}>
              {contributing && <Loader2 className="w-4 h-4 animate-spin" />}
              Add Money
            </button>
          </div>
        </form>
      </Modal>

      {/* Contribution History Modal */}
      <Modal
        open={Boolean(historyGoal)}
        onClose={() => setHistoryGoal(null)}
        title={`Contributions — ${historyGoal?.name || ''}`}
        subtitle={`Saved ${formatCurrency(historyGoal?.currentAmount || 0, currency)} of ${formatCurrency(
          historyGoal?.targetAmount || 0,
          currency
        )}`}
      >
        {!historyGoal?.contributions?.length ? (
          <p className="text-sm text-slate-500 text-center py-6">
            No contributions recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
            {historyGoal.contributions.map((c) => (
              <div key={c._id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    +{formatCurrency(c.amount, currency)}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatDate(c.date, dateFormat)} · {c.sourceLocation}
                    {c.note ? ` · ${c.note}` : ''}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Savings Goal"
        message={`Delete "${deleteTarget?.name}"? Its contribution history will also be removed.`}
      />
    </div>
  );
};
