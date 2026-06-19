import { Router } from 'express';
import protect from '../middleware/auth.js';
import { loginLimiter } from '../middleware/security.js';
import { validateLogin, validateIdentityBody } from '../middleware/validate.js';
import * as auth from '../controllers/auth.controller.js';
import * as health from '../controllers/health.controller.js';
import * as students from '../controllers/student.controller.js';
import * as monitoring from '../controllers/monitoring.controller.js';
import * as recordings from '../controllers/recording.controller.js';
import * as reports from '../controllers/report.controller.js';
import * as sessions from '../controllers/session.controller.js';
import * as screenshots from '../controllers/screenshot.controller.js';
import * as timeline from '../controllers/timeline.controller.js';
import * as identity from '../controllers/identity.controller.js';
import * as face from '../controllers/face.controller.js';
import * as aiMonitoring from '../controllers/aiMonitoring.controller.js';
import * as exams from '../controllers/exam.controller.js';
import * as assignments from '../controllers/assignment.controller.js';
import * as analytics from '../controllers/analytics.controller.js';
import * as adminLogs from '../controllers/adminLog.controller.js';
import * as exporter from '../controllers/export.controller.js';

const router = Router();

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Health (public + protected performance)
router.get('/health', wrap(health.getHealth));
router.get('/health/performance', protect, wrap(health.getPerformance));

// Auth
router.post('/auth/login', loginLimiter, validateLogin, wrap(auth.login));
router.post('/auth/logout', protect, wrap(auth.logout));
router.get('/auth/me', protect, wrap(auth.me));

// Dashboard stats
router.get('/stats', protect, wrap(students.getStats));

// Students
router.get('/students', protect, wrap(students.listStudents));
router.get('/students/pending', protect, wrap(students.getPendingRequests));
router.get('/students/active', protect, wrap(students.getActiveStudents));
router.get('/students/:id', protect, wrap(students.getStudent));
router.post('/students/:id/approve', protect, wrap(students.approveStudent));
router.post('/students/:id/reject', protect, wrap(students.rejectStudent));

// Phase 7: Identity verification
router.get('/identity', protect, wrap(identity.listVerifications));
router.get('/identity/:studentId', protect, wrap(identity.getVerification));
router.post('/identity/reference', protect, validateIdentityBody, wrap(identity.submitReference));
router.post('/identity/verify', protect, validateIdentityBody, wrap(identity.verifyLive));

// Phase 8: Face monitoring
router.get('/face/events', protect, wrap(face.listEvents));
router.get('/face/monitoring', protect, wrap(face.monitoringBoard));
router.get('/face/student/:studentId', protect, wrap(face.getStudentFaceStatus));

// Phase 9: AI vision monitoring
router.get('/ai/detections', protect, wrap(aiMonitoring.listDetections));
router.get('/ai/monitoring', protect, wrap(aiMonitoring.monitoringBoard));
router.get('/ai/student/:studentId', protect, wrap(aiMonitoring.studentDetections));

// Activity logs
router.get('/logs', protect, wrap(monitoring.listLogs));

// Warnings
router.get('/warnings', protect, wrap(monitoring.listWarnings));
router.post('/warnings/:id/ack', protect, wrap(monitoring.acknowledgeWarning));

// AI violations
router.get('/ai-violations', protect, wrap(monitoring.listAiViolations));

// Proctoring violations
router.get('/violations', protect, wrap(monitoring.listViolationRecords));
router.get('/monitoring/stats', protect, wrap(monitoring.monitoringStats));

// Recordings
router.get('/recordings', protect, wrap(recordings.listRecordings));
router.get('/recordings/:id', protect, wrap(recordings.getRecording));
router.post('/recordings', wrap(recordings.saveRecordingMetadata));

// Screenshots
router.get('/screenshots', protect, wrap(screenshots.listScreenshots));
router.get('/screenshots/latest', protect, wrap(screenshots.latestScreenshots));

// Timeline
router.get('/timeline/:studentId', protect, wrap(timeline.getTimeline));

// Sessions & reports
router.get('/sessions', protect, wrap(sessions.listSessions));
router.get('/sessions/:id', protect, wrap(sessions.getSession));
router.get('/reports', protect, wrap(reports.listReports));
router.get('/reports/file/:id/download', protect, wrap(reports.downloadReport));
router.get('/reports/detail/:id', protect, wrap(reports.getReportById));
router.get('/reports/:studentId', protect, wrap(reports.getReport));
router.post('/reports/:studentId/generate', protect, wrap(reports.generateReport));

// Analytics
router.get('/analytics', protect, wrap(analytics.analytics));
router.get('/analytics/insights', protect, wrap(analytics.insights));
router.get('/analytics/rankings', protect, wrap(analytics.rankings));
router.get('/analytics/activity', protect, wrap(analytics.activityTrends));
router.get('/analytics/violations', protect, wrap(analytics.violationAnalytics));
router.get('/analytics/export/pdf', protect, wrap(analytics.exportAnalyticsPdf));

// Exam management
router.get('/exams', protect, wrap(exams.listExams));
router.post('/exams', protect, wrap(exams.createExam));
router.get('/exams/:id', protect, wrap(exams.getExam));
router.put('/exams/:id', protect, wrap(exams.updateExam));
router.delete('/exams/:id', protect, wrap(exams.deleteExam));

// Assignments
router.get('/assignments', protect, wrap(assignments.listAssignments));
router.post('/assignments', protect, wrap(assignments.assignStudent));
router.put('/assignments/:id', protect, wrap(assignments.updateAssignment));
router.delete('/assignments/:id', protect, wrap(assignments.unassignStudent));

// Admin audit logs
router.get('/admin-logs', protect, wrap(adminLogs.listAdminLogs));

// Export
router.get('/export/reports.csv', protect, wrap(exporter.exportReports));
router.get('/export/sessions.csv', protect, wrap(exporter.exportSessions));
router.get('/export/warnings.csv', protect, wrap(exporter.exportWarnings));
router.get('/export/violations.csv', protect, wrap(exporter.exportViolations));
router.get('/export/rankings.csv', protect, wrap(exporter.exportRankings));
router.get('/export/analytics-summary.csv', protect, wrap(exporter.exportAnalyticsSummary));

export default router;
