import api from './api';

const appointmentService = {
  async bookAppointment(payload) {
    const { data } = await api.post('/appointments', payload);
    return data;
  },

  async getMyAppointments() {
    const { data } = await api.get('/appointments/my');
    return data;
  },

  async getAppointmentById(appointmentId) {
    const { data } = await api.get(`/appointments/${appointmentId}`);
    return data;
  },

  async cancelAppointment(appointmentId) {
    const { data } = await api.patch(`/appointments/${appointmentId}/cancel`);
    return data;
  },
};

export default appointmentService;
