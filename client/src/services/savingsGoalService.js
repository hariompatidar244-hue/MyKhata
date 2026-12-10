import api from './api';

export const savingsGoalService = {
  getAll: async () => {
    const { data } = await api.get('/savings-goals');
    return data;
  },
  create: async (payload) => {
    const { data } = await api.post('/savings-goals', payload);
    return data;
  },
  update: async (id, payload) => {
    const { data } = await api.put(`/savings-goals/${id}`, payload);
    return data;
  },
  contribute: async (id, payload) => {
    const { data } = await api.post(`/savings-goals/${id}/contribute`, payload);
    return data;
  },
  remove: async (id) => {
    const { data } = await api.delete(`/savings-goals/${id}`);
    return data;
  },
};
