import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { categoryService } from '../services/categoryService';
import { useAuth } from './AuthContext';

const FinanceContext = createContext(null);

export const FinanceProvider = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [dataVersion, setDataVersion] = useState(0);

  // Global Quick Transaction Modal state
  const [txModal, setTxModal] = useState({
    open: false,
    mode: 'expense', // 'income' | 'expense'
    transaction: null,
    lockType: false,
  });

  const refreshCategories = useCallback(async () => {
    if (!isAuthenticated) {
      setCategories([]);
      return;
    }
    setCategoriesLoading(true);
    try {
      const data = await categoryService.getAll();
      setCategories(data.categories || []);
    } catch {
      // Handled silently or by page
    } finally {
      setCategoriesLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshCategories();
  }, [refreshCategories, dataVersion]);

  const notifyDataChanged = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  const openAddIncome = useCallback((lockType = false) => {
    setTxModal({
      open: true,
      mode: 'income',
      transaction: null,
      lockType,
    });
  }, []);

  const openAddExpense = useCallback((lockType = false) => {
    setTxModal({
      open: true,
      mode: 'expense',
      transaction: null,
      lockType,
    });
  }, []);

  const openEditTransaction = useCallback((transaction) => {
    setTxModal({
      open: true,
      mode: transaction.type,
      transaction,
      lockType: false,
    });
  }, []);

  const closeTxModal = useCallback(() => {
    setTxModal((prev) => ({ ...prev, open: false, transaction: null }));
  }, []);

  return (
    <FinanceContext.Provider
      value={{
        categories,
        categoriesLoading,
        refreshCategories,
        dataVersion,
        notifyDataChanged,
        txModal,
        openAddIncome,
        openAddExpense,
        openEditTransaction,
        closeTxModal,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
};

export const useFinance = () => {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used inside FinanceProvider');
  return ctx;
};
