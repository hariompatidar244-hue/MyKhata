import api from './api';

export const authService = {
  getRegistrationStatus: async () => {
    const { data } = await api.get('/auth/registration-status');
    return data;
  },
  register: async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    return data;
  },
  login: async (payload) => {
    const { data } = await api.post('/auth/login', payload);
    return data;
  },
  getMe: async () => {
    const { data } = await api.get('/auth/me');
    return data;
  },
  updateProfile: async (payload) => {
    const { data } = await api.put('/auth/profile', payload);
    return data;
  },
  changePassword: async (payload) => {
    const { data } = await api.put('/auth/change-password', payload);
    return data;
  },
  exportAllData: async () => {
    const { data } = await api.get('/auth/export');
    return data;
  },
};
