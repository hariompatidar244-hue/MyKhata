import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, AlertTriangle, Loader2, Tags } from 'lucide-react';
import { categoryService } from '../services/categoryService';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import { CategoryIcon } from '../components/CategoryIcon';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { COLOR_PALETTE, ICON_NAMES } from '../utils/constants';
import { getErrorMessage } from '../utils/format';

export const CategoriesPage = () => {
  const { categories, categoriesLoading, notifyDataChanged } = useFinance();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('expense'); // 'expense' | 'income'

  // Add / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [name, setName] = useState('');
  const [type, setType] = useState('expense');
  const [icon, setIcon] = useState('Tag');
  const [color, setColor] = useState('#ef4444');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Simple delete & safe reassign delete
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [reassignTarget, setReassignTarget] = useState(null);
  const [reassignToId, setReassignToId] = useState('');
  const [deleting, setDeleting] = useState(false);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === activeTab),
    [categories, activeTab]
  );

  const replacementOptions = useMemo(() => {
    if (!reassignTarget) return [];
    return categories.filter(
      (c) => c.type === reassignTarget.type && c._id !== reassignTarget._id
    );
  }, [categories, reassignTarget]);

  const openCreateModal = () => {
    setEditingCat(null);
    setName('');
    setType(activeTab);
    setIcon(activeTab === 'income' ? 'Wallet' : 'Tag');
    setColor(activeTab === 'income' ? '#10b981' : '#ef4444');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (cat) => {
    setEditingCat(cat);
    setName(cat.name);
    setType(cat.type);
    setIcon(cat.icon || 'Tag');
    setColor(cat.color || '#64748b');
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim()) {
      setFormError('Category name is required.');
      return;
    }

    setSaving(true);
    try {
      if (editingCat) {
        await categoryService.update(editingCat._id, {
          name: name.trim(),
          type,
          icon,
          color,
        });
        showToast('Category updated.', 'success');
      } else {
        await categoryService.create({
          name: name.trim(),
          type,
          icon,
          color,
        });
        showToast('Category created!', 'success');
      }
      setModalOpen(false);
      notifyDataChanged();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClick = (cat) => {
    if ((cat.transactionCount || 0) > 0 || (cat.budgetCount || 0) > 0) {
      const candidates = categories.filter(
        (c) => c.type === cat.type && c._id !== cat._id
      );
      setReassignTarget(cat);
      setReassignToId(candidates[0]?._id || '');
    } else {
      setDeleteTarget(cat);
    }
  };

  const handleSimpleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await categoryService.remove(deleteTarget._id);
      showToast(`Deleted "${deleteTarget.name}".`, 'success');
      setDeleteTarget(null);
      notifyDataChanged();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleReassignAndDelete = async (e) => {
    e.preventDefault();
    if (!reassignTarget || !reassignToId) return;
    setDeleting(true);
    try {
      await categoryService.remove(reassignTarget._id, reassignToId);
      showToast(
        `Transactions reassigned and "${reassignTarget.name}" deleted.`,
        'success'
      );
      setReassignTarget(null);
      notifyDataChanged();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            Category Management
          </h3>
          <p className="text-xs text-slate-500">
            Customize icons, colors, expense categories, and income sources
          </p>
        </div>
        <button type="button" onClick={openCreateModal} className="btn-primary text-xs">
          <Plus className="w-4 h-4" /> Add Category
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('expense')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'expense'
              ? 'bg-rose-600 text-white shadow-sm'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          Expense Categories ({categories.filter((c) => c.type === 'expense').length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('income')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'income'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          Income Sources ({categories.filter((c) => c.type === 'income').length})
        </button>
      </div>

      {categoriesLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card p-4 h-20 animate-pulse" />
          ))}
        </div>
      ) : filteredCategories.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Tags}
            title="No categories found"
            description="Create a custom category to organize your finances."
            action={
              <button type="button" onClick={openCreateModal} className="btn-primary text-xs">
                <Plus className="w-4 h-4" /> Add Category
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredCategories.map((cat) => (
            <div
              key={cat._id}
              className="card-hover p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm"
                  style={{ backgroundColor: cat.color }}
                >
                  <CategoryIcon name={cat.icon} className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                    {cat.name}
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    {cat.transactionCount || 0} tx
                    {cat.budgetCount > 0 ? ` · ${cat.budgetCount} budget` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditModal(cat)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/60"
                  title="Edit category"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteClick(cat)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                  title="Delete category"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Category Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCat ? 'Edit Category' : 'Add New Category'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Category Name *
              </label>
              <input
                type="text"
                placeholder="e.g., Dairy, Freelance, Gifts"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input-field"
                required
                autoFocus
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Category Type *
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                disabled={Boolean(editingCat && editingCat.transactionCount > 0)}
                className="input-field"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Choose Color
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-7 h-7 rounded-full transition-transform ${
                    color === c ? 'scale-110 ring-2 ring-offset-2 ring-slate-900 dark:ring-white' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-8 h-8 rounded-lg border-0 bg-transparent cursor-pointer"
                title="Custom color"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Choose Icon
            </label>
            <div className="grid grid-cols-7 sm:grid-cols-8 gap-2 max-h-44 overflow-y-auto p-2 rounded-xl border border-slate-200 dark:border-slate-700">
              {ICON_NAMES.map((ic) => {
                const selected = icon === ic;
                return (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setIcon(ic)}
                    className={`p-2 rounded-xl flex items-center justify-center transition-all ${
                      selected
                        ? 'text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    style={selected ? { backgroundColor: color } : undefined}
                    title={ic}
                  >
                    <CategoryIcon name={ic} className="w-4 h-4" />
                  </button>
                );
              })}
            </div>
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
              {editingCat ? 'Update Category' : 'Create Category'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Safe Delete with Reassignment Modal */}
      <Modal
        open={Boolean(reassignTarget)}
        onClose={() => setReassignTarget(null)}
        title={`Safely Delete "${reassignTarget?.name || ''}"`}
      >
        <form onSubmit={handleReassignAndDelete} className="space-y-4">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
            <p>
              <strong>{reassignTarget?.name}</strong> is currently linked to{' '}
              <strong>{reassignTarget?.transactionCount || 0}</strong> transaction(s) and{' '}
              <strong>{reassignTarget?.budgetCount || 0}</strong> budget(s). To protect your
              financial history, choose a replacement category to move them to before deleting.
            </p>
          </div>

          {replacementOptions.length === 0 ? (
            <p className="text-sm text-rose-600">
              No other {reassignTarget?.type} category exists. Create another category first
              before deleting this one.
            </p>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Reassign Existing Records To *
              </label>
              <select
                value={reassignToId}
                onChange={(e) => setReassignToId(e.target.value)}
                className="input-field"
                required
              >
                {replacementOptions.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setReassignTarget(null)}
              className="btn-secondary"
              disabled={deleting}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={deleting || replacementOptions.length === 0}
              className="btn-danger"
            >
              {deleting ? 'Reassigning...' : 'Reassign & Delete'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleSimpleDelete}
        loading={deleting}
        title="Delete Category"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? It has no linked transactions.`}
      />
    </div>
  );
};
