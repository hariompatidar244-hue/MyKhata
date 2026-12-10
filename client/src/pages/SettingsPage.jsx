import { useState } from 'react';
import {
  User,
  Lock,
  Palette,
  Download,
  LogOut,
  Loader2,
  Check,
  Shield,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { authService } from '../services/authService';
import { LOCATIONS } from '../utils/constants';
import { formatDate, getErrorMessage } from '../utils/format';
import { exportTransactionsCSV } from '../utils/exportUtils';

export const SettingsPage = () => {
  const { user, updateUser, logout, dateFormat } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();

  // Profile & Preferences Form
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [defaultLocation, setDefaultLocation] = useState(
    user?.defaultLocation || 'Indore'
  );
  const [currency, setCurrency] = useState(user?.settings?.currency || 'INR');
  const [prefDateFormat, setPrefDateFormat] = useState(
    user?.settings?.dateFormat || 'DD-MM-YYYY'
  );
  const [budgetThreshold, setBudgetThreshold] = useState(
    user?.settings?.budgetAlertThreshold || 80
  );
  const [savingProfile, setSavingProfile] = useState(false);

  // Change Password Form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [exporting, setExporting] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await authService.updateProfile({
        name: name.trim(),
        email: email.trim(),
        defaultLocation,
        settings: {
          currency,
          dateFormat: prefDateFormat,
          theme,
          budgetAlertThreshold: Number(budgetThreshold),
        },
      });
      updateUser(res.user);
      showToast('Profile & preferences saved.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleThemeSelect = async (selectedTheme) => {
    setTheme(selectedTheme);
    try {
      const res = await authService.updateProfile({
        settings: { theme: selectedTheme },
      });
      updateUser(res.user);
    } catch {
      // Theme already applied visually
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      showToast('New password must be at least 6 characters.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('New passwords do not match.', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      const res = await authService.changePassword({
        currentPassword,
        newPassword,
      });
      showToast(res.message || 'Password updated.', 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleExportJSON = async () => {
    setExporting(true);
    try {
      const data = await authService.exportAllData();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mykhata-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Complete JSON backup downloaded.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleExportAllCSV = async () => {
    setExporting(true);
    try {
      const data = await authService.exportAllData();
      exportTransactionsCSV(
        data.transactions || [],
        dateFormat,
        `mykhata-all-transactions-${new Date().toISOString().slice(0, 10)}.csv`
      );
      showToast('All transactions CSV downloaded.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">Settings</h3>
        <p className="text-xs text-slate-500">
          Manage your profile, currency, date format, theme, security, and backups
        </p>
      </div>

      {/* Profile & Localization Preferences */}
      <form onSubmit={handleSaveProfile} className="card p-6 space-y-5">
        <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-3">
          <User className="w-4 h-4 text-emerald-600" />
          <h4 className="font-bold text-sm text-slate-900 dark:text-white">
            Profile & Display Preferences
          </h4>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Default Location
            </label>
            <select
              value={defaultLocation}
              onChange={(e) => setDefaultLocation(e.target.value)}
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
              Currency
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="input-field"
            >
              <option value="INR">INR (₹) — Indian Rupee (Default)</option>
              <option value="USD">USD ($) — US Dollar</option>
              <option value="EUR">EUR (€) — Euro</option>
              <option value="GBP">GBP (£) — British Pound</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Date Format (Asia/Kolkata)
            </label>
            <select
              value={prefDateFormat}
              onChange={(e) => setPrefDateFormat(e.target.value)}
              className="input-field"
            >
              <option value="DD-MM-YYYY">DD-MM-YYYY (Default)</option>
              <option value="MM-DD-YYYY">MM-DD-YYYY</option>
              <option value="YYYY-MM-DD">YYYY-MM-DD</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Default Budget Alert Threshold ({budgetThreshold}%)
            </label>
            <input
              type="range"
              min="50"
              max="95"
              step="5"
              value={budgetThreshold}
              onChange={(e) => setBudgetThreshold(Number(e.target.value))}
              className="w-full accent-emerald-600 mt-2"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={savingProfile} className="btn-primary text-xs">
            {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
            Save Profile & Settings
          </button>
        </div>
      </form>

      {/* Theme Selection */}
      <div className="card p-6 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-3">
          <Palette className="w-4 h-4 text-emerald-600" />
          <h4 className="font-bold text-sm text-slate-900 dark:text-white">
            Appearance Theme
          </h4>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            { id: 'light', title: 'Light Mode', desc: 'Clean bright fintech interface' },
            { id: 'dark', title: 'Dark Mode', desc: 'Comfortable low-light slate palette' },
          ].map((opt) => {
            const active = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleThemeSelect(opt.id)}
                className={`p-4 rounded-2xl border text-left flex items-center justify-between transition-all ${
                  active
                    ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div>
                  <p className="font-semibold text-sm text-slate-900 dark:text-white">
                    {opt.title}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{opt.desc}</p>
                </div>
                {active && (
                  <span className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                    <Check className="w-3.5 h-3.5" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Change Password */}
      <form onSubmit={handleChangePassword} className="card p-6 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-3">
          <Lock className="w-4 h-4 text-emerald-600" />
          <h4 className="font-bold text-sm text-slate-900 dark:text-white">
            Security & Change Password
          </h4>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Current Password
            </label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              New Password
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Confirm New Password
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="input-field"
              required
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={savingPassword} className="btn-secondary text-xs">
            {savingPassword && <Loader2 className="w-4 h-4 animate-spin" />}
            Update Password
          </button>
        </div>
      </form>

      {/* Data Export & Account Info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="card p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Download className="w-4 h-4 text-emerald-600" />
            <h4 className="font-bold text-sm text-slate-900 dark:text-white">
              Data Export & Backup
            </h4>
          </div>
          <p className="text-xs text-slate-500">
            Download a complete copy of your MongoDB financial records anytime.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleExportAllCSV}
              disabled={exporting}
              className="btn-secondary text-xs"
            >
              <Download className="w-3.5 h-3.5" /> Export Transactions CSV
            </button>
            <button
              type="button"
              onClick={handleExportJSON}
              disabled={exporting}
              className="btn-primary text-xs"
            >
              <Download className="w-3.5 h-3.5" /> Full JSON Backup
            </button>
          </div>
        </div>

        <div className="card p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Shield className="w-4 h-4 text-emerald-600" />
            <h4 className="font-bold text-sm text-slate-900 dark:text-white">
              Account Details
            </h4>
          </div>
          <div className="text-xs space-y-1.5 text-slate-600 dark:text-slate-300">
            <p>
              <span className="text-slate-400">Timezone:</span>{' '}
              {user?.settings?.timezone || 'Asia/Kolkata'}
            </p>
            <p>
              <span className="text-slate-400">Account Created:</span>{' '}
              {formatDate(user?.createdAt, dateFormat)}
            </p>
            <p>
              <span className="text-slate-400">Access Mode:</span> Private Single-User Ledger
            </p>
          </div>
          <button type="button" onClick={logout} className="btn-danger text-xs">
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </div>
    </div>
  );
};
