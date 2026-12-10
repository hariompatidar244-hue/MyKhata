import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '../services/authService';
import { useTheme } from './ThemeContext';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const { setTheme } = useTheme();

  const syncUserTheme = useCallback(
    (u) => {
      if (u?.settings?.theme) {
        setTheme(u.settings.theme);
      }
    },
    [setTheme]
  );

  const loadUser = useCallback(async () => {
    const token = localStorage.getItem('mykhata_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await authService.getMe();
      setUser(data.user);
      syncUserTheme(data.user);
    } catch {
      localStorage.removeItem('mykhata_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [syncUserTheme]);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null);
    };
    window.addEventListener('mykhata:unauthorized', onUnauthorized);
    return () => window.removeEventListener('mykhata:unauthorized', onUnauthorized);
  }, []);

  const login = async (credentials) => {
    const data = await authService.login(credentials);
    localStorage.setItem('mykhata_token', data.token);
    setUser(data.user);
    syncUserTheme(data.user);
    return data;
  };

  const register = async (payload) => {
    const data = await authService.register(payload);
    localStorage.setItem('mykhata_token', data.token);
    setUser(data.user);
    syncUserTheme(data.user);
    return data;
  };

  const logout = () => {
    localStorage.removeItem('mykhata_token');
    setUser(null);
  };

  const updateUser = (updatedUser) => {
    setUser(updatedUser);
    syncUserTheme(updatedUser);
  };

  const currency = user?.settings?.currency || 'INR';
  const dateFormat = user?.settings?.dateFormat || 'DD-MM-YYYY';

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        currency,
        dateFormat,
        login,
        register,
        logout,
        updateUser,
        refreshUser: loadUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
