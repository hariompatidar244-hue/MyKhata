import { useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Loader2 } from 'lucide-react';
import { Modal } from './Modal';
import { useFinance } from '../context/FinanceContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { transactionService } from '../services/transactionService';
import { LOCATIONS, PAYMENT_METHODS } from '../utils/constants';
import { getErrorMessage, toInputDate } from '../utils/format';

export const TransactionModal = () => {
  const {
    txModal,
    closeTxModal,
    categories,
    notifyDataChanged,
  } = useFinance();
  const { user } = useAuth();
  const { showToast } = useToast();

  const isEditing = Boolean(txModal.transaction);

  const [type, setType] = useState('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [date, setDate] = useState(toInputDate());
  const [location, setLocation] = useState('Indore');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  useEffect(() => {
    if (!txModal.open) return;
    setError('');
    if (txModal.transaction) {
      const tx = txModal.transaction;
      setType(tx.type);
      setAmount(String(tx.amount));
      setCategory(tx.category?._id || tx.category || '');
      setDate(toInputDate(tx.date));
      setLocation(tx.location || user?.defaultLocation || 'Indore');
      setPaymentMethod(tx.paymentMethod || 'UPI');
      setDescription(tx.description || '');
      setNotes(tx.notes || '');
    } else {
      const initialType = txModal.mode || 'expense';
      setType(initialType);
      setAmount('');
      const matchingCats = categories.filter((c) => c.type === initialType);
      setCategory(matchingCats[0]?._id || '');
      setDate(toInputDate());
      setLocation(user?.defaultLocation || 'Indore');
      setPaymentMethod('UPI');
      setDescription('');
      setNotes('');
    }
  }, [txModal.open, txModal.transaction, txModal.mode, categories, user?.defaultLocation]);

  const handleTypeSwitch = (newType) => {
    if (txModal.lockType) return;
    setType(newType);
    const matchingCats = categories.filter((c) => c.type === newType);
    setCategory(matchingCats[0]?._id || '');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const numAmount = Number(amount);
    if (!amount || !Number.isFinite(numAmount) || numAmount <= 0) {
      setError('Please enter a valid positive amount.');
      return;
    }
    if (!category) {
      setError(`Please select ${type === 'income' ? 'an income source' : 'a category'}.`);
      return;
    }
    if (!date) {
      setError('Please select a date.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        type,
        amount: numAmount,
        category,
        date,
        location,
        paymentMethod,
        description: description.trim(),
        notes: notes.trim(),
      };

      const res = isEditing
        ? await transactionService.update(txModal.transaction._id, payload)
        : await transactionService.create(payload);

      showToast(
        res.message || `${type === 'income' ? 'Income' : 'Expense'} saved!`,
        'success'
      );

      if (res.alerts && res.alerts.length > 0) {
        res.alerts.forEach((alert) => {
          showToast(
            alert.message,
            alert.severity === 'error' ? 'error' : 'warning',
            alert.title,
            6500
          );
        });
      }

      notifyDataChanged();
      closeTxModal();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={txModal.open}
      onClose={closeTxModal}
      title={
        isEditing
          ? `Edit ${type === 'income' ? 'Income' : 'Expense'}`
          : type === 'income'
          ? 'Add Income'
          : 'Add Expense'
      }
      subtitle="All amounts are stored in INR (₹) with IST date accuracy"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {!txModal.lockType && (
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => handleTypeSwitch('expense')}
              className={`flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold transition-all ${
                type === 'expense'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" />
              Expense
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('income')}
              className={`flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold transition-all ${
                type === 'income'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              <ArrowDownLeft className="w-4 h-4" />
              Income
            </button>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Amount (₹) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="input-field font-semibold text-base"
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
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="input-field"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              {type === 'income' ? 'Income Source *' : 'Expense Category *'}
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="input-field"
              required
            >
              <option value="">Select...</option>
              {filteredCategories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Payment Method *
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="input-field"
              required
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
            Location *
          </label>
          <div className="grid grid-cols-3 gap-2">
            {LOCATIONS.map((loc) => (
              <button
                key={loc}
                type="button"
                onClick={() => setLocation(loc)}
                className={`py-2 px-3 rounded-xl text-sm font-medium border transition-all ${
                  location === loc
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {loc}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
            Description
          </label>
          <input
            type="text"
            maxLength={200}
            placeholder={
              type === 'income'
                ? 'e.g., Monthly salary, Wheat harvest sale...'
                : 'e.g., Lunch at Rajwada, Electricity bill...'
            }
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="input-field"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
            Notes (Optional)
          </label>
          <textarea
            rows={2}
            maxLength={1000}
            placeholder="Any extra details or reference..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="input-field resize-none"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={closeTxModal}
            className="btn-secondary"
            disabled={submitting}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className={type === 'income' ? 'btn-primary' : 'btn-danger'}
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {isEditing
              ? 'Save Changes'
              : type === 'income'
              ? 'Add Income'
              : 'Add Expense'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
