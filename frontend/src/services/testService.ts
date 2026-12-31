import api from './api';

export const testService = {
  // Test Types (Dynamic Master)
  async getTestTypes(params?: Record<string, string | boolean>) {
    const res = await api.get('/test-types/', { params: { ...params, page_size: 200 } });
    return res.data.results ?? res.data;
  },
  async createTestType(data: Record<string, unknown>) {
    const res = await api.post('/test-types/', data);
    return res.data;
  },
  async updateTestType(id: string, data: Record<string, unknown>) {
    const res = await api.put(`/test-types/${id}/`, data);
    return res.data;
  },
  async deleteTestType(id: string) {
    const res = await api.delete(`/test-types/${id}/`);
    return res.data;
  },

  // Tests
  async getTests(params?: Record<string, string>) {
    const res = await api.get('/tests/', { params: { ...params, page_size: 200 } });
    return res.data.results ?? res.data;
  },
  async getTest(id: string) {
    const res = await api.get(`/tests/${id}/`);
    return res.data;
  },
  async createTest(data: Record<string, unknown>) {
    const res = await api.post('/tests/', data);
    return res.data;
  },
  async updateTest(id: string, data: Record<string, unknown>) {
    const res = await api.put(`/tests/${id}/`, data);
    return res.data;
  },
  async deleteTest(id: string) {
    const res = await api.delete(`/tests/${id}/`);
    return res.data;
  },
  async duplicateTest(id: string) {
    const res = await api.post(`/tests/${id}/duplicate/`);
    return res.data;
  },

  // Question Bank
  async getQuestions(params?: Record<string, string>) {
    const res = await api.get('/questions/', { params: { ...params, page_size: 500 } });
    return res.data.results ?? res.data;
  },
  async createQuestion(data: Record<string, unknown>) {
    const res = await api.post('/questions/', data);
    return res.data;
  },
  async deleteQuestion(id: string) {
    const res = await api.delete(`/questions/${id}/`);
    return res.data;
  },
  async importQuestions(testId: string, file: File) {
    const form = new FormData();
    form.append('test', testId);
    form.append('file', file);
    const res = await api.post('/questions/import/', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  // Online MCQ Engine
  async startTest(testId: string) {
    const res = await api.post(`/tests/${testId}/start/`);
    return res.data;
  },
  async saveAnswer(testId: string, payload: { question: string; selected_option?: string | null; is_marked_for_review?: boolean }) {
    const res = await api.post(`/tests/${testId}/save-answer/`, payload);
    return res.data;
  },
  async submitTest(testId: string) {
    const res = await api.post(`/tests/${testId}/submit/`);
    return res.data;
  },
  async getAttemptResult(attemptId: string) {
    const res = await api.get(`/test-attempts/${attemptId}/result/`);
    return res.data;
  },

  // Results & Analytics
  async getTestResults(params?: Record<string, string>) {
    const res = await api.get('/test-results/', { params: { ...params, page_size: 200 } });
    return res.data.results ?? res.data;
  },
  async enterManualResult(data: Record<string, unknown>) {
    const res = await api.post('/test-results/manual/', data);
    return res.data;
  },
  async updateResult(id: string, data: Record<string, unknown>) {
    const res = await api.put(`/test-results/${id}/`, data);
    return res.data;
  },
  async getAnalytics(params?: Record<string, string>) {
    const res = await api.get('/test-results/analytics/', { params });
    return res.data;
  },
};
