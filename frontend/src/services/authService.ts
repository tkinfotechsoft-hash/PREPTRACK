import api from './api';

export interface UserProfile {
  id: string;
  username: string;
  is_superuser?: boolean;
  full_name: string;
  email: string;
  profile_image: string | null;
  bio: string;
  active_examination: string | null;
  active_examination_name: string | null;
}

export interface UserSettings {
  id: string;
  daily_study_target_hours: number;
  preferred_start_time: string;
  preferred_end_time: string;
  study_days: string[];
  default_session_duration_minutes: number;
  revision_intervals: number[];
  auto_revision_suggestions: boolean;
  theme_mode: 'dark' | 'light' | 'system';
  timezone: string;
  date_format: string;
  week_start_day: 'Monday' | 'Sunday';
  browser_notifications_enabled: boolean;
  notify_study_targets: boolean;
  notify_upcoming_tests: boolean;
  notify_revisions_due: boolean;
  notify_overdue_topics: boolean;
}

export const authService = {
  async login(username: string, password: string) {
    const res = await api.post('/auth/login/', { username, password });
    sessionStorage.setItem('preptrack_access', res.data.access);
    sessionStorage.setItem('preptrack_refresh', res.data.refresh);
    return res.data;
  },

  async logout() {
    const refresh = sessionStorage.getItem('preptrack_refresh');
    try {
      await api.post('/auth/logout/', { refresh });
    } finally {
      sessionStorage.removeItem('preptrack_access');
      sessionStorage.removeItem('preptrack_refresh');
    }
  },

  async getProfile(): Promise<UserProfile> {
    const res = await api.get('/auth/profile/');
    return res.data;
  },

  async updateProfile(data: Partial<UserProfile> | FormData): Promise<UserProfile> {
    const isForm = data instanceof FormData;
    const res = await api.put('/auth/profile/', data, {
      headers: isForm ? { 'Content-Type': 'multipart/form-data' } : undefined,
    });
    return res.data;
  },

  async getSettings(): Promise<UserSettings> {
    const res = await api.get('/auth/settings/');
    return res.data;
  },

  async updateSettings(data: Partial<UserSettings>): Promise<UserSettings> {
    const res = await api.put('/auth/settings/', data);
    return res.data;
  },

  async changePassword(old_password: string, new_password: string) {
    const res = await api.post('/auth/change-password/', { old_password, new_password });
    return res.data;
  },

  async getUsers() {
    const res = await api.get('/auth/users/');
    return res.data.results ?? res.data;
  },

  async createUser(data: { username: string; email?: string; full_name?: string; password: string }) {
    const res = await api.post('/auth/users/', data);
    return res.data;
  },

  async toggleUserActive(userId: number) {
    const res = await api.post(`/auth/users/${userId}/toggle-active/`);
    return res.data;
  },
};
