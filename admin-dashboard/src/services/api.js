import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5055/api';

const api = axios.create({
  baseURL: API_URL,
});

// Attach the stored JWT to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('proctor_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// On 401, clear session and bounce to login
api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('proctor_token');
      localStorage.removeItem('proctor_admin');
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: (email, password) => api.post('/auth/login', { email, password }).then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
};

export const dataApi = {
  stats: () => api.get('/stats').then((r) => r.data),
  students: (params) => api.get('/students', { params }).then((r) => r.data),
  pending: () => api.get('/students/pending').then((r) => r.data),
  active: () => api.get('/students/active').then((r) => r.data),
  approve: (id) => api.post(`/students/${id}/approve`).then((r) => r.data),
  reject: (id, reason) => api.post(`/students/${id}/reject`, { reason }).then((r) => r.data),
  logs: (params) => api.get('/logs', { params }).then((r) => r.data),
  warnings: (params) => api.get('/warnings', { params }).then((r) => r.data),
  ackWarning: (id) => api.post(`/warnings/${id}/ack`).then((r) => r.data),
  aiViolations: (params) => api.get('/ai-violations', { params }).then((r) => r.data),
  violations: (params) => api.get('/violations', { params }).then((r) => r.data),
  monitoringStats: () => api.get('/monitoring/stats').then((r) => r.data),
  recordings: (params) => api.get('/recordings', { params }).then((r) => r.data),
  screenshots: (params) => api.get('/screenshots', { params }).then((r) => r.data),
  latestScreenshots: () => api.get('/screenshots/latest').then((r) => r.data),
  timeline: (studentId) => api.get(`/timeline/${studentId}`).then((r) => r.data),
  sessions: () => api.get('/sessions').then((r) => r.data),
  session: (id) => api.get(`/sessions/${id}`).then((r) => r.data),
  reports: (params) => api.get('/reports', { params }).then((r) => r.data),
  report: (studentId) => api.get(`/reports/${studentId}`).then((r) => r.data),
  reportById: (id) => api.get(`/reports/detail/${id}`).then((r) => r.data),
  generateReport: (studentId) => api.post(`/reports/${studentId}/generate`).then((r) => r.data),
  downloadReport: (id) => api.get(`/reports/file/${id}/download`).then((r) => r.data),

  // Phase 5 / Phase 10
  analytics: (days = 14, period = 'daily') =>
    api.get('/analytics', { params: { days, period } }).then((r) => r.data),
  insights: () => api.get('/analytics/insights').then((r) => r.data),
  rankings: (sortBy = 'risk', limit = 50) =>
    api.get('/analytics/rankings', { params: { sortBy, limit } }).then((r) => r.data),
  activityTrends: (period = 'daily') =>
    api.get('/analytics/activity', { params: { period } }).then((r) => r.data),
  violationAnalytics: (limit = 10) =>
    api.get('/analytics/violations', { params: { limit } }).then((r) => r.data),
  exams: (params) => api.get('/exams', { params }).then((r) => r.data),
  exam: (id) => api.get(`/exams/${id}`).then((r) => r.data),
  createExam: (body) => api.post('/exams', body).then((r) => r.data),
  updateExam: (id, body) => api.put(`/exams/${id}`, body).then((r) => r.data),
  deleteExam: (id) => api.delete(`/exams/${id}`).then((r) => r.data),
  assignments: (params) => api.get('/assignments', { params }).then((r) => r.data),
  assign: (examId, studentId) => api.post('/assignments', { examId, studentId }).then((r) => r.data),
  unassign: (id) => api.delete(`/assignments/${id}`).then((r) => r.data),
  adminLogs: (params) => api.get('/admin-logs', { params }).then((r) => r.data),
  health: () => api.get('/health').then((r) => r.data),
  performanceHealth: () => api.get('/health/performance').then((r) => r.data),
  identity: (studentId) => api.get(`/identity/${studentId}`).then((r) => r.data),
  verifications: (params) => api.get('/identity', { params }).then((r) => r.data),
  faceEvents: (params) => api.get('/face/events', { params }).then((r) => r.data),
  faceMonitoring: () => api.get('/face/monitoring').then((r) => r.data),
  faceStudent: (studentId) => api.get(`/face/student/${studentId}`).then((r) => r.data),
  aiMonitoring: () => api.get('/ai/monitoring').then((r) => r.data),
  aiDetections: (params) => api.get('/ai/detections', { params }).then((r) => r.data),
  aiStudent: (studentId) => api.get(`/ai/student/${studentId}`).then((r) => r.data),
};

/** Trigger a browser download of a server CSV export (with auth header). */
export async function downloadCsv(path, filename) {
  const res = await api.get(path, { responseType: 'blob' });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export { API_URL };
export default api;
