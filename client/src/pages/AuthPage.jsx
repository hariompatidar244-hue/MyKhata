import { useEffect, useState } from 'react';
import {
  IndianRupee,
  Lock,
  Mail,
  User,
  MapPin,
  Loader2,
  Sun,
  Moon,
  ShieldCheck,
} from 'lucide-react';
import { authService } from '../services/authService';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { LOCATIONS } from '../utils/constants';
import { getErrorMessage } from '../utils/format';

export const AuthPage = () => {
  const { login, register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [checkingStatus, setCheckingStatus] = useState(true);
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [mode, setMode] = useState('login'); // 'login' | 'register'

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [defaultLocation, setDefaultLocation] = useState('Indore');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const fetchStatus = async () => {
    setCheckingStatus(true);
    setStatusError('');
    try {
      const data = await authService.getRegistrationStatus();
      const open = Boolean(data.registrationOpen);
      setRegistrationOpen(open);
      setMode(open ? 'register' : 'login');
    } catch (err) {
      setStatusError(
        getErrorMessage(
          err,
          'Unable to reach the MyKhata backend server. Make sure MongoDB and the server are running.'
        )
      );
    } finally {
      setCheckingStatus(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'register') {
      if (name.trim().length < 2) {
        setError('Please enter your full name (at least 2 characters).');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        await register({
          name: name.trim(),
          email: email.trim(),
          password,
          defaultLocation,
        });
        showToast('Welcome to MyKhata! Your account is ready.', 'success');
      } else {
        await login({ email: email.trim(), password });
        showToast('Signed in successfully.', 'success');
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center items-center p-4 bg-gradient-to-br from-slate-50 via-emerald-50/30 to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <button
        type="button"
        onClick={toggleTheme}
        className="fixed top-4 right-4 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 shadow-sm"
        aria-label="Toggle theme"
      >
        {theme === 'dark' ? (
          <Sun className="w-4 h-4 text-amber-400" />
        ) : (
          <Moon className="w-4 h-4" />
        )}
      </button>

      <div className="w-full max-w-md">
        <div className="text-center mb-7">
          <div className="inline-flex w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 items-center justify-center text-white shadow-lg shadow-emerald-500/25 mb-4">
            <IndianRupee className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            MyKhata
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Personal Finance & Location-Wise Expense Manager
          </p>
        </div>

        <div className="card p-6 sm:p-8">
          {checkingStatus ? (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
              <p className="text-sm">Checking workspace status...</p>
            </div>
          ) : statusError ? (
            <div className="py-6 space-y-4 text-center">
              <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm">
                <p className="font-semibold mb-1">Backend Server Unreachable</p>
                <p className="text-xs opacity-90">{statusError}</p>
              </div>
              <button
                type="button"
                onClick={fetchStatus}
                className="btn-primary w-full"
              >
                Retry Connection
              </button>
            </div>
          ) : (
            <>
              {registrationOpen ? (
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 mb-6">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError('');
                    }}
                    className={`py-2 rounded-lg text-sm font-semibold transition-all ${
                      mode === 'register'
                        ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Setup Account
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError('');
                    }}
                    className={`py-2 rounded-lg text-sm font-semibold transition-all ${
                      mode === 'login'
                        ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Sign In
                  </button>
                </div>
              ) : (
                <div className="mb-6 flex items-center gap-2.5 p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>
                    Private instance — Sign in with your registered account.
                  </span>
                </div>
              )}

              <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-1">
                {mode === 'register' ? 'Create Your Khata Account' : 'Welcome Back'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
                {mode === 'register'
                  ? 'First-time setup. Public registration closes automatically after this account.'
                  : 'Track your Indore, Village, and Other finances in one place.'}
              </p>

              {error && (
                <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'register' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="e.g., Rahul Patidar"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="input-field pl-10"
                        required
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="input-field pl-10"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="input-field pl-10"
                      required
                    />
                  </div>
                </div>

                {mode === 'register' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        Confirm Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="password"
                          placeholder="••••••••"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="input-field pl-10"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        Primary Location
                      </label>
                      <div className="relative">
                        <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <select
                          value={defaultLocation}
                          onChange={(e) => setDefaultLocation(e.target.value)}
                          className="input-field pl-10"
                        >
                          {LOCATIONS.map((loc) => (
                            <option key={loc} value={loc}>
                              {loc}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary w-full py-3 text-sm font-semibold"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {mode === 'register' ? 'Create Account & Start' : 'Sign In to MyKhata'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
