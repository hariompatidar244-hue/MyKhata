import { Calendar, CreditCard, FileText, MapPin, Pencil, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import { CategoryIcon } from './CategoryIcon';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDate } from '../utils/format';

export const TransactionDetailsModal = ({
  transaction,
  onClose,
  onEdit,
  onDelete,
}) => {
  const { currency, dateFormat } = useAuth();
  if (!transaction) return null;

  const isIncome = transaction.type === 'income';

  return (
    <Modal
      open={Boolean(transaction)}
      onClose={onClose}
      title="Transaction Details"
      maxWidth="max-w-md"
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70">
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center text-white shadow-sm"
              style={{
                backgroundColor:
                  transaction.category?.color || (isIncome ? '#10b981' : '#ef4444'),
              }}
            >
              <CategoryIcon name={transaction.category?.icon} className="w-5 h-5" />
            </div>
            <div>
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {transaction.category?.name || 'Uncategorized'}
              </p>
              <span
                className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full mt-0.5 ${
                  isIncome
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                }`}
              >
                {isIncome ? 'Income' : 'Expense'}
              </span>
            </div>
          </div>
          <p
            className={`text-xl font-bold ${
              isIncome
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {isIncome ? '+' : '-'} {formatCurrency(transaction.amount, currency)}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="p-3 rounded-xl border border-slate-100 dark:border-slate-800">
            <p className="text-xs text-slate-500 flex items-center gap-1.5 mb-1">
              <Calendar className="w-3.5 h-3.5" /> Date
            </p>
            <p className="font-medium text-slate-900 dark:text-slate-100">
              {formatDate(transaction.date, dateFormat)}
            </p>
          </div>
          <div className="p-3 rounded-xl border border-slate-100 dark:border-slate-800">
            <p className="text-xs text-slate-500 flex items-center gap-1.5 mb-1">
              <MapPin className="w-3.5 h-3.5" /> Location
            </p>
            <p className="font-medium text-slate-900 dark:text-slate-100">
              {transaction.location}
            </p>
          </div>
          <div className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 col-span-2">
            <p className="text-xs text-slate-500 flex items-center gap-1.5 mb-1">
              <CreditCard className="w-3.5 h-3.5" /> Payment Method
            </p>
            <p className="font-medium text-slate-900 dark:text-slate-100">
              {transaction.paymentMethod}
            </p>
          </div>
        </div>

        {(transaction.description || transaction.notes) && (
          <div className="space-y-3">
            {transaction.description && (
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" /> Description
                </p>
                <p className="text-sm text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl">
                  {transaction.description}
                </p>
              </div>
            )}
            {transaction.notes && (
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1">Notes</p>
                <p className="text-sm text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl whitespace-pre-wrap">
                  {transaction.notes}
                </p>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          {onEdit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(transaction);
              }}
              className="btn-secondary"
            >
              <Pencil className="w-4 h-4" /> Edit
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onDelete(transaction);
              }}
              className="btn-danger"
            >
              <Trash2 className="w-4 h-4" /> Delete
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
};
