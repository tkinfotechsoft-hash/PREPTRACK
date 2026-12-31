import api from './api';

export const studyService = {
  // Schedules
  async getSchedules(params?: Record<string, string>) {
    const res = await api.get('/study-schedules/', { params: { ...params, page_size: 200 } });
    return res.data.results ?? res.data;
  },
  async createSchedule(data: Record<string, unknown>) {
    const res = await api.post('/study-schedules/', data);
    return res.data;
  },
  async updateSchedule(id: string, data: Record<string, unknown>) {
    const res = await api.put(`/study-schedules/${id}/`, data);
    return res.data;
  },
  async deleteSchedule(id: string) {
    const res = await api.delete(`/study-schedules/${id}/`);
    return res.data;
  },
  async reschedule(id: string, data: { study_date: string; start_time?: string; end_time?: string }) {
    const res = await api.post(`/study-schedules/${id}/reschedule/`, data);
    return res.data;
  },
  async duplicateSchedule(id: string, study_date?: string) {
    const res = await api.post(`/study-schedules/${id}/duplicate/`, { study_date });
    return res.data;
  },
  async markScheduleStatus(id: string, status: string) {
    const res = await api.post(`/study-schedules/${id}/mark-status/`, { status });
    return res.data;
  },

  // Progress & Study Logs
  async getProgressList(params?: Record<string, string>) {
    const res = await api.get('/progress/', { params: { ...params, page_size: 200 } });
    return res.data.results ?? res.data;
  },
  async updateProgress(data: Record<string, unknown>) {
    const res = await api.post('/progress/update/', data);
    return res.data;
  },
  async getStudyLogs(params?: Record<string, string>) {
    const res = await api.get('/study-logs/', { params: { ...params, page_size: 200 } });
    return res.data.results ?? res.data;
  },
};
