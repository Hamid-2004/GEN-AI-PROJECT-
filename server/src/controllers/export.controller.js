import { Report, ExamSession, Warning, Violation } from '../models/index.js';
import { toCsv } from '../services/csv.service.js';
import { getStudentRankings } from '../services/analytics.service.js';
import { auditLog } from '../services/audit.service.js';

function send(res, filename, csv) {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
}

export async function exportReports(req, res) {
  const reports = await Report.find().sort({ generatedAt: -1 }).lean();
  const csv = toCsv(
    [
      { key: 'studentName', label: 'Student Name' },
      { key: 'studentId', label: 'Student ID' },
      { key: 'studentEmail', label: 'Email' },
      { key: 'examDurationSeconds', label: 'Duration (s)' },
      { key: 'warningCount', label: 'Warnings' },
      { key: 'aiViolationCount', label: 'AI Violations' },
      { key: 'tabSwitches', label: 'Tab Switches' },
      { key: 'browserSwitches', label: 'Browser Switches' },
      { key: 'focusLossEvents', label: 'Focus Loss' },
      { key: 'screenshotCount', label: 'Screenshots' },
      { key: 'riskScore', label: 'Risk Score' },
      { key: 'riskLevel', label: 'Risk Level' },
      { key: 'generatedAt', label: 'Generated At' },
    ],
    reports
  );
  await auditLog(req.admin, 'EXPORT_DATA', { target: 'reports.csv', detail: `${reports.length} reports` });
  send(res, 'reports.csv', csv);
}

export async function exportSessions(req, res) {
  const sessions = await ExamSession.find().sort({ startedAt: -1 }).lean();
  const csv = toCsv(
    [
      { key: 'studentName', label: 'Student Name' },
      { key: 'studentId', label: 'Student ID' },
      { key: 'studentEmail', label: 'Email' },
      { key: 'ipAddress', label: 'IP Address' },
      { key: 'status', label: 'Status' },
      { key: 'startedAt', label: 'Started' },
      { key: 'endedAt', label: 'Ended' },
      { key: 'durationSeconds', label: 'Duration (s)' },
      { key: 'tabSwitches', label: 'Tab Switches' },
      { key: 'focusLossEvents', label: 'Focus Loss' },
      { key: 'warningEvents', label: 'Warnings' },
      { key: 'aiViolations', label: 'AI Violations' },
      { key: 'screenshotCount', label: 'Screenshots' },
    ],
    sessions
  );
  await auditLog(req.admin, 'EXPORT_DATA', { target: 'sessions.csv', detail: `${sessions.length} sessions` });
  send(res, 'sessions.csv', csv);
}

export async function exportWarnings(req, res) {
  const warnings = await Warning.find().sort({ createdAt: -1 }).lean();
  const csv = toCsv(
    [
      { key: 'studentName', label: 'Student Name' },
      { key: 'studentId', label: 'Student ID' },
      { key: 'type', label: 'Type' },
      { key: 'severity', label: 'Severity' },
      { key: 'website', label: 'Website' },
      { key: 'message', label: 'Message' },
      { key: 'createdAt', label: 'Timestamp' },
    ],
    warnings
  );
  await auditLog(req.admin, 'EXPORT_DATA', { target: 'warnings.csv', detail: `${warnings.length} warnings` });
  send(res, 'warnings.csv', csv);
}

export async function exportViolations(req, res) {
  const violations = await Violation.find().sort({ timestamp: -1 }).lean();
  const csv = toCsv(
    [
      { key: 'studentName', label: 'Student Name' },
      { key: 'studentId', label: 'Student ID' },
      { key: 'type', label: 'Type' },
      { key: 'severity', label: 'Severity' },
      { key: 'message', label: 'Message' },
      { key: 'timestamp', label: 'Timestamp' },
    ],
    violations
  );
  await auditLog(req.admin, 'EXPORT_DATA', { target: 'violations.csv', detail: `${violations.length} violations` });
  send(res, 'violations.csv', csv);
}

export async function exportRankings(req, res) {
  const sortBy = ['risk', 'violations', 'warnings'].includes(req.query.sortBy)
    ? req.query.sortBy
    : 'risk';
  const { rankings } = await getStudentRankings({ sortBy, limit: 200 });
  const csv = toCsv(
    [
      { key: 'rank', label: 'Rank' },
      { key: 'studentId', label: 'Student ID' },
      { key: 'name', label: 'Name' },
      { key: 'compositeScore', label: 'Risk Score' },
      { key: 'riskLevel', label: 'Risk Level' },
      { key: 'violationCount', label: 'Violations' },
      { key: 'warningCount', label: 'Warnings' },
      { key: 'aiViolationCount', label: 'AI Violations' },
      { key: 'aiRiskScore', label: 'AI Risk Score' },
    ],
    rankings
  );
  await auditLog(req.admin, 'EXPORT_DATA', { target: 'rankings.csv', detail: `sort=${sortBy}` });
  send(res, `rankings-${sortBy}.csv`, csv);
}

export async function exportAnalyticsSummary(req, res) {
  const { getAnalytics } = await import('../services/analytics.service.js');
  const data = await getAnalytics({ days: 30, period: 'daily' });
  const rows = [
    { metric: 'Total Students', value: data.dashboard.totalStudents },
    { metric: 'Active Students', value: data.dashboard.activeStudents },
    { metric: 'Total Warnings', value: data.dashboard.totalWarnings },
    { metric: 'Total Violations', value: data.dashboard.totalViolations },
    { metric: 'Critical Alerts', value: data.dashboard.criticalAlerts },
    { metric: 'Total Exams', value: data.totals.totalExams },
    { metric: 'Total Sessions', value: data.totals.totalSessions },
    { metric: 'Avg Exam Duration (s)', value: data.totals.avgExamDurationSeconds },
  ];
  const csv = toCsv(
    [
      { key: 'metric', label: 'Metric' },
      { key: 'value', label: 'Value' },
    ],
    rows
  );
  await auditLog(req.admin, 'EXPORT_DATA', { target: 'analytics-summary.csv' });
  send(res, 'analytics-summary.csv', csv);
}
