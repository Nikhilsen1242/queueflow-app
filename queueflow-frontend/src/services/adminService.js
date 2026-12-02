import api from './api';

const adminService = {
  async getStats() {
    const { data } = await api.get('/admin/stats');
    return data;
  },

  async getProviders() {
    const { data } = await api.get('/admin/providers');
    return data;
  },

  async approveProvider(centreId, approved = true) {
    const { data } = await api.patch(`/admin/providers/${centreId}/approve`, null, {
      params: { approved },
    });
    return data;
  },

  async toggleActive(centreId, active) {
    const { data } = await api.patch(`/admin/providers/${centreId}/active`, null, {
      params: { active },
    });
    return data;
  },
};

export default adminService;
