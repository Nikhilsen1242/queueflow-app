import api from './api';

const centreService = {
  async listCentres({ category = '', search = '' } = {}) {
    const params = {};
    if (category) params.category = category;
    if (search) params.search = search;
    const { data } = await api.get('/centres', { params });
    return data;
  },

  async listCategories() {
    const { data } = await api.get('/centres/categories');
    return data;
  },

  async getCentreById(centreId) {
    const { data } = await api.get(`/centres/${centreId}`);
    return data;
  },

  async getCentreSlots(centreId, date) {
    const params = date ? { date } : {};
    const { data } = await api.get(`/centres/${centreId}/slots`, { params });
    return data;
  },

  async getLiveQueue(centreId, date) {
    const params = date ? { date } : {};
    const { data } = await api.get(`/centres/${centreId}/queue`, { params });
    return data;
  },
};

export default centreService;
