import api from './api';

export const analyticsService = {
  getDashboard: async (params = {}) => {
    const { data } = await api.get('/analytics/dashboard', { params });
    return data;
  },
  getReports: async (params = {}) => {
    const { data } = await api.get('/analytics/reports', { params });
    return data;
  },
};
