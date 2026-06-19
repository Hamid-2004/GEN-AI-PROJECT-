import { ActivityLog, Warning, AiViolation } from '../models/index.js';
import { auditLog } from '../services/audit.service.js';
import { listViolations, getMonitoringStats } from '../services/monitoring.service.js';

export async function listLogs(req, res) {
  const { studentId, type, limit = 200 } = req.query;
  const filter = {};
  if (studentId) filter.studentId = studentId;
  if (type) filter.type = type;
  const logs = await ActivityLog.find(filter)
    .sort({ createdAt: -1 })
    .limit(Math.min(Number(limit) || 200, 1000))
    .lean();
  res.json(logs);
}

export async function listWarnings(req, res) {
  const { studentId, severity, limit = 200, today } = req.query;
  const filter = {};
  if (studentId) filter.studentId = studentId;
  if (severity) filter.severity = severity;
  if (today === 'true') {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    filter.createdAt = { $gte: start };
  }
  const warnings = await Warning.find(filter)
    .sort({ createdAt: -1 })
    .limit(Math.min(Number(limit) || 200, 1000))
    .lean();
  res.json(warnings);
}

export async function acknowledgeWarning(req, res) {
  const warning = await Warning.findByIdAndUpdate(
    req.params.id,
    { acknowledged: true },
    { new: true }
  );
  if (!warning) return res.status(404).json({ message: 'Warning not found' });
  await auditLog(req.admin, 'ACK_WARNING', {
    target: warning.studentId,
    detail: `Acknowledged ${warning.type}`,
  });
  res.json(warning);
}

export async function listAiViolations(req, res) {
  const { studentId, limit = 200 } = req.query;
  const filter = {};
  if (studentId) filter.studentId = studentId;
  const violations = await AiViolation.find(filter)
    .sort({ createdAt: -1 })
    .limit(Math.min(Number(limit) || 200, 1000))
    .lean();
  res.json(violations);
}

export async function listViolationRecords(req, res) {
  const violations = await listViolations(req.query);
  res.json(violations);
}

export async function monitoringStats(req, res) {
  const stats = await getMonitoringStats();
  res.json(stats);
}
