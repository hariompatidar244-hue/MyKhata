import api from './api';

export const transactionService = {
  getAll: async (params = {}) => {
    const { data } = await api.get('/transactions', { params });
    return data;
  },
  getById: async (id) => {
    const { data } = await api.get(`/transactions/${id}`);
    return data;
  },
  create: async (payload) => {
    const { data } = await api.post('/transactions', payload);
    return data;
  },
  update: async (id, payload) => {
    const { data } = await api.put(`/transactions/${id}`, payload);
    return data;
  },
  remove: async (id) => {
    const { data } = await api.delete(`/transactions/${id}`);
    return data;
  },
};
