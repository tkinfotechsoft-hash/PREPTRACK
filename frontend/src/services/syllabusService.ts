import api from './api';

export const syllabusService = {
  // Examinations
  async getExaminations(params?: Record<string, string>) {
    const res = await api.get('/examinations/', { params });
    return res.data.results ?? res.data;
  },
  async createExamination(data: Record<string, unknown>) {
    const res = await api.post('/examinations/', data);
    return res.data;
  },
  async updateExamination(id: string, data: Record<string, unknown>) {
    const res = await api.put(`/examinations/${id}/`, data);
    return res.data;
  },
  async deleteExamination(id: string) {
    const res = await api.delete(`/examinations/${id}/`);
    return res.data;
  },
  async setActiveExamination(id: string) {
    const res = await api.post(`/examinations/${id}/set-active/`);
    return res.data;
  },

  // Hierarchy
  async getHierarchy(examinationId?: string, includeArchived = false) {
    const res = await api.get('/syllabus/hierarchy/', {
      params: { examination: examinationId || undefined, include_archived: includeArchived },
    });
    return res.data;
  },

  // Subjects
  async getSubjects(examinationId?: string) {
    const res = await api.get('/subjects/', { params: { examination: examinationId || undefined, page_size: 200 } });
    return res.data.results ?? res.data;
  },
  async createSubject(data: Record<string, unknown>) {
    const res = await api.post('/subjects/', data);
    return res.data;
  },
  async updateSubject(id: string, data: Record<string, unknown>) {
    const res = await api.put(`/subjects/${id}/`, data);
    return res.data;
  },
  async deleteSubject(id: string) {
    const res = await api.delete(`/subjects/${id}/`);
    return res.data;
  },

  // Main Topics
  async getMainTopics(subjectId?: string) {
    const res = await api.get('/main-topics/', { params: { subject: subjectId || undefined, page_size: 500 } });
    return res.data.results ?? res.data;
  },
  async createMainTopic(data: Record<string, unknown>) {
    const res = await api.post('/main-topics/', data);
    return res.data;
  },
  async updateMainTopic(id: string, data: Record<string, unknown>) {
    const res = await api.put(`/main-topics/${id}/`, data);
    return res.data;
  },
  async deleteMainTopic(id: string) {
    const res = await api.delete(`/main-topics/${id}/`);
    return res.data;
  },

  // Subtopics
  async getSubTopics(params?: Record<string, string>) {
    const res = await api.get('/subtopics/', { params: { ...params, page_size: 500 } });
    return res.data.results ?? res.data;
  },
  async createSubTopic(data: Record<string, unknown>) {
    const res = await api.post('/subtopics/', data);
    return res.data;
  },
  async updateSubTopic(id: string, data: Record<string, unknown>) {
    const res = await api.put(`/subtopics/${id}/`, data);
    return res.data;
  },
  async deleteSubTopic(id: string) {
    const res = await api.delete(`/subtopics/${id}/`);
    return res.data;
  },
  async reorderSubTopics(ordered_ids: string[]) {
    const res = await api.post('/subtopics/reorder/', { ordered_ids });
    return res.data;
  },

  // Bulk Import
  async importSyllabus(examinationId: string, file: File) {
    const form = new FormData();
    form.append('examination', examinationId);
    form.append('file', file);
    const res = await api.post('/syllabus/import/', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },
};
