import api from './api';

export const notificationService = {
  getAll: async (limit = 25) => {
    const { data } = await api.get('/notifications', { params: { limit } });
    return data;
  },
  markRead: async (id) => {
    const { data } = await api.put(`/notifications/${id}/read`);
    return data;
  },
  markAllRead: async () => {
    const { data } = await api.put('/notifications/read-all');
    return data;
  },
  remove: async (id) => {
    const { data } = await api.delete(`/notifications/${id}`);
    return data;
  },
};
