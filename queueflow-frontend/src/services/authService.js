import api from './api';

const authService = {
  async register(payload) {
    const { data } = await api.post('/auth/register', payload);
    return data;
  },

  async login(payload) {
    const { data } = await api.post('/auth/login', payload);
    return data;
  },

  async getCurrentUser() {
    const { data } = await api.get('/auth/me');
    return data;
  },

  async updateProfile(payload) {
    const { data } = await api.put('/auth/me', payload);
    return data;
  },

  async changePassword(payload) {
    const { data } = await api.patch('/auth/me/password', payload);
    return data;
  },
};

export default authService;
