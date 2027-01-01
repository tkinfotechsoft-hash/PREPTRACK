import api from './api';

export const reportService = {
  async getDashboardSummary(examinationId?: string, date?: string) {
    const res = await api.get('/dashboard/summary/', {
      params: { examination: examinationId || undefined, date: date || undefined },
    });
    return res.data;
  },
  async getWeeklyAnalytics(examinationId?: string, date?: string) {
    const res = await api.get('/dashboard/weekly-analytics/', {
      params: { examination: examinationId || undefined, date: date || undefined },
    });
    return res.data;
  },
  async getSubjectProgress(examinationId?: string) {
    const res = await api.get('/dashboard/subject-progress/', {
      params: { examination: examinationId || undefined },
    });
    return res.data;
  },
  async getTestPerformance(examinationId?: string) {
    const res = await api.get('/dashboard/test-performance/', {
      params: { examination: examinationId || undefined },
    });
    return res.data;
  },
  async getReport(period: 'daily' | 'weekly' | 'monthly', examinationId?: string, date?: string) {
    const res = await api.get(`/reports/${period}/`, {
      params: { examination: examinationId || undefined, date: date || undefined },
    });
    return res.data;
  },
  async exportReport(period: 'daily' | 'weekly' | 'monthly', format: 'pdf' | 'xlsx' | 'csv', examinationId?: string) {
    const res = await api.get(`/reports/${period}/`, {
      params: { export: format, examination: examinationId || undefined },
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `preptrack_${period}_report.${format}`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
  async globalSearch(q: string) {
    const res = await api.get('/search/', { params: { q } });
    return res.data.results ?? [];
  },
  async downloadBackup() {
    const res = await api.get('/backup/', { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'preptrack_backup.json');
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
  async getStorageMetrics() {
    const res = await api.get('/storage-metrics/');
    return res.data;
  },
};
