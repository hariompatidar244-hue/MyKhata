import api from './api';

export const budgetService = {
  getAll: async (month, year) => {
    const { data } = await api.get('/budgets', { params: { month, year } });
    return data;
  },
  upsert: async (payload) => {
    const { data } = await api.post('/budgets', payload);
    return data;
  },
  remove: async (id) => {
    const { data } = await api.delete(`/budgets/${id}`);
    return data;
  },
  copyPrevious: async (month, year) => {
    const { data } = await api.post('/budgets/copy-previous', { month, year });
    return data;
  },
};
