import api from './api';

export const productivityService = {
  // Revisions
  async getRevisions(params?: Record<string, string>) {
    const res = await api.get('/revisions/', { params: { ...params, page_size: 200 } });
    return res.data.results ?? res.data;
  },
  async getRevisionSummary() {
    const res = await api.get('/revisions/summary/');
    return res.data;
  },
  async createRevision(data: Record<string, unknown>) {
    const res = await api.post('/revisions/', data);
    return res.data;
  },
  async updateRevision(id: string, data: Record<string, unknown>) {
    const res = await api.put(`/revisions/${id}/`, data);
    return res.data;
  },
  async completeRevision(id: string, data?: Record<string, unknown>) {
    const res = await api.post(`/revisions/${id}/complete/`, data || {});
    return res.data;
  },
  async deleteRevision(id: string) {
    const res = await api.delete(`/revisions/${id}/`);
    return res.data;
  },

  // Goals
  async getGoals(params?: Record<string, string>) {
    const res = await api.get('/goals/', { params: { ...params, page_size: 200 } });
    return res.data.results ?? res.data;
  },
  async createGoal(data: Record<string, unknown>) {
    const res = await api.post('/goals/', data);
    return res.data;
  },
  async updateGoal(id: string, data: Record<string, unknown>) {
    const res = await api.put(`/goals/${id}/`, data);
    return res.data;
  },
  async deleteGoal(id: string) {
    const res = await api.delete(`/goals/${id}/`);
    return res.data;
  },

  // Notes
  async getNotes(params?: Record<string, string | boolean>) {
    const res = await api.get('/notes/', { params: { ...params, page_size: 200 } });
    return res.data.results ?? res.data;
  },
  async createNote(data: Record<string, unknown>) {
    const res = await api.post('/notes/', data);
    return res.data;
  },
  async updateNote(id: string, data: Record<string, unknown>) {
    const res = await api.put(`/notes/${id}/`, data);
    return res.data;
  },
  async deleteNote(id: string) {
    const res = await api.delete(`/notes/${id}/`);
    return res.data;
  },
  async togglePinNote(id: string) {
    const res = await api.post(`/notes/${id}/toggle-pin/`);
    return res.data;
  },
  async toggleArchiveNote(id: string) {
    const res = await api.post(`/notes/${id}/toggle-archive/`);
    return res.data;
  },

  // Notifications
  async getNotifications() {
    const res = await api.get('/notifications/', { params: { page_size: 100 } });
    return res.data.results ?? res.data;
  },
  async markNotificationRead(id: string) {
    const res = await api.post(`/notifications/${id}/mark-read/`);
    return res.data;
  },
  async markAllNotificationsRead() {
    const res = await api.post('/notifications/mark-all-read/');
    return res.data;
  },
};
