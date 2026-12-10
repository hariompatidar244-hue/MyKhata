import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  AlertTriangle,
  XCircle,
  Trophy,
  ArrowDownLeft,
  ArrowUpRight,
  Trash2,
} from 'lucide-react';
import { notificationService } from '../services/notificationService';
import { useFinance } from '../context/FinanceContext';
import { formatDate } from '../utils/format';
import { useAuth } from '../context/AuthContext';

const TYPE_ICONS = {
  income_added: { icon: ArrowDownLeft, cls: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60' },
  expense_added: { icon: ArrowUpRight, cls: 'text-rose-600 bg-rose-50 dark:bg-rose-950/60' },
  budget_warning: { icon: AlertTriangle, cls: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60' },
  budget_exceeded: { icon: XCircle, cls: 'text-rose-600 bg-rose-50 dark:bg-rose-950/60' },
  goal_achieved: { icon: Trophy, cls: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60' },
};

export const NotificationBell = () => {
  const { dataVersion } = useFinance();
  const { dateFormat } = useAuth();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const panelRef = useRef(null);

  const loadNotifications = useCallback(async () => {
    try {
      const data = await notificationService.getAll(20);
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // ignore quietly
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications, dataVersion]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const handleMarkRead = async (id) => {
    await notificationService.markRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const handleMarkAllRead = async () => {
    await notificationService.markAllRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  const handleDelete = async (id) => {
    const target = notifications.find((n) => n._id === id);
    await notificationService.remove(id);
    setNotifications((prev) => prev.filter((n) => n._id !== id));
    if (target && !target.isRead) {
      setUnreadCount((c) => Math.max(0, c - 1));
    }
  };

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="relative p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
        aria-label="Notifications"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Notifications
              </h4>
              <p className="text-xs text-slate-500">{unreadCount} unread</p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Mark all read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {notifications.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                No notifications yet.
              </div>
            ) : (
              notifications.map((n) => {
                const cfg = TYPE_ICONS[n.type] || TYPE_ICONS.expense_added;
                const Icon = cfg.icon;
                return (
                  <div
                    key={n._id}
                    className={`p-3.5 flex items-start gap-3 transition-colors ${
                      n.isRead
                        ? 'opacity-75'
                        : 'bg-emerald-50/30 dark:bg-emerald-950/10'
                    }`}
                  >
                    <div className={`p-2 rounded-xl shrink-0 ${cfg.cls}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {n.title}
                        </p>
                        <span className="text-[10px] text-slate-400 shrink-0">
                          {formatDate(n.createdAt, dateFormat)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                        {n.message}
                      </p>
                    </div>
                    <div className="flex flex-col gap-1">
                      {!n.isRead && (
                        <button
                          type="button"
                          onClick={() => handleMarkRead(n._id)}
                          title="Mark as read"
                          className="p-1 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(n._id)}
                        title="Dismiss"
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
