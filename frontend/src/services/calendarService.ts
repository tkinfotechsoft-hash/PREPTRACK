import api from './api';

export const calendarService = {
  async getEvents(params?: Record<string, string>) {
    const res = await api.get('/calendar/events/', { params: { ...params, page_size: 500 } });
    return res.data.results ?? res.data;
  },
  async createEvent(data: Record<string, unknown>) {
    const res = await api.post('/calendar/events/', data);
    return res.data;
  },
  async updateEvent(id: string, data: Record<string, unknown>) {
    const res = await api.put(`/calendar/events/${id}/`, data);
    return res.data;
  },
  async deleteEvent(id: string) {
    const res = await api.delete(`/calendar/events/${id}/`);
    return res.data;
  },
};
