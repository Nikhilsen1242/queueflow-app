import api from './api';

const providerService = {
  async getMyCentre() {
    const { data } = await api.get('/provider/centre');
    return data;
  },

  async upsertMyCentre(payload) {
    const { data } = await api.put('/provider/centre', payload);
    return data;
  },

  async generateSlots(payload) {
    const { data } = await api.post('/provider/slots/generate', payload);
    return data;
  },

  async getMySlots(date) {
    const params = date ? { date } : {};
    const { data } = await api.get('/provider/slots', { params });
    return data;
  },

  async toggleSlotBlock(slotId) {
    const { data } = await api.patch(`/provider/slots/${slotId}/toggle-block`);
    return data;
  },

  async getQueue(date) {
    const params = date ? { date } : {};
    const { data } = await api.get('/provider/queue', { params });
    return data;
  },

  async callNextToken(date) {
    const params = date ? { date } : {};
    const { data } = await api.post('/provider/queue/next', null, { params });
    return data;
  },

  async checkInToken(code, date) {
    const params = date ? { date } : {};
    const { data } = await api.post('/provider/queue/check-in', { code }, { params });
    return data;
  },

  async markCompleted(appointmentId) {
    const { data } = await api.patch(`/provider/appointments/${appointmentId}/complete`);
    return data;
  },

  async markNoShow(appointmentId) {
    const { data } = await api.patch(`/provider/appointments/${appointmentId}/no-show`);
    return data;
  },

  async cancelAppointment(appointmentId) {
    const { data } = await api.patch(`/provider/appointments/${appointmentId}/cancel`);
    return data;
  },
};

export default providerService;
