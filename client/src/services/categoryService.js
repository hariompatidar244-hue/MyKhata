import api from './api';

export const categoryService = {
  getAll: async (type) => {
    const params = type ? { type } : {};
    const { data } = await api.get('/categories', { params });
    return data;
  },
  create: async (payload) => {
    const { data } = await api.post('/categories', payload);
    return data;
  },
  update: async (id, payload) => {
    const { data } = await api.put(`/categories/${id}`, payload);
    return data;
  },
  remove: async (id, reassignTo) => {
    const params = reassignTo ? { reassignTo } : {};
    const { data } = await api.delete(`/categories/${id}`, { params });
    return data;
  },
};
