import {
  Student,
  Warning,
  Violation,
  ViolationAudit,
  ExamSession,
  ActivityLog,
  Screenshot,
} from '../models/index.js';
import { auditLog } from './audit.service.js';
import { saveBase64Image } from './storage.service.js';
import { addTimelineEntry, TIMELINE_EVENTS } from './timeline.service.js';
import {
  getActiveSession,
  saveViolationScreenshot,
  refreshSessionRisk,
} from './session.service.js';

/** Default severity mapping for each violation type */
export const VIOLATION_CONFIG = {
  TAB_SWITCH: { severity: 'MEDIUM', asWarning: true },
  FULLSCREEN_EXIT: { severity: 'HIGH', asWarning: false },
  MULTIPLE_MONITOR: { severity: 'HIGH', asWarning: false },
  FACE_NOT_DETECTED: { severity: 'HIGH', asWarning: false },
  MULTIPLE_FACES: { severity: 'CRITICAL', asWarning: false },
  SCREEN_BLOCKED: { severity: 'HIGH', asWarning: false },
  SUSPICIOUS_ACTIVITY: { severity: 'MEDIUM', asWarning: true },
};

function humanize(value = '') {
  return value
    .toString()
    .replace(/[_-]/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function normalizeType(raw = '') {
  const key = raw.toString().toUpperCase().replace(/[\s-]+/g, '_');
  const map = {
    TAB_SWITCH: 'TAB_SWITCH',
    FULLSCREEN_EXIT: 'FULLSCREEN_EXIT',
    FULLSCREEN: 'FULLSCREEN_EXIT',
    MULTIPLE_MONITOR: 'MULTIPLE_MONITOR',
    MULTIPLE_MONITORS: 'MULTIPLE_MONITOR',
    MULTI_MONITOR: 'MULTIPLE_MONITOR',
    FACE_NOT_DETECTED: 'FACE_NOT_DETECTED',
    FACE_MISSING: 'FACE_NOT_DETECTED',
    NO_FACE: 'FACE_NOT_DETECTED',
    MULTIPLE_FACES: 'MULTIPLE_FACES',
    SCREEN_BLOCKED: 'SCREEN_BLOCKED',
    SUSPICIOUS_ACTIVITY: 'SUSPICIOUS_ACTIVITY',
  };
  return map[key] || (VIOLATION_CONFIG[key] ? key : 'SUSPICIOUS_ACTIVITY');
}

function resolveSeverity(type, override) {
  if (override) return override.toString().toUpperCase();
  return VIOLATION_CONFIG[type]?.severity || 'MEDIUM';
}

function severityToProctorState(severity) {
  if (severity === 'CRITICAL' || severity === 'HIGH') return 'CRITICAL';
  if (severity === 'MEDIUM' || severity === 'LOW') return 'WARNING';
  return 'MONITORING';
}

/**
 * Persist screenshot evidence and return the public URL path.
 */
export function persistEvidence(payload = {}, studentId, eventType) {
  if (payload.screenshot) return payload.screenshot;
  if (payload.screenshotPath) return payload.screenshotPath;
  if (payload.image) {
    const saved = saveBase64Image(payload.image, { studentId, eventType });
    return saved.publicUrl;
  }
  return '';
}

async function resolveSessionId(studentId) {
  const session = await getActiveSession(studentId);
  return session?._id || null;
}

/**
 * Write immutable violation audit entry.
 */
export async function writeViolationAudit({ action, student, studentName, details, meta = {} }) {
  try {
    return await ViolationAudit.create({
      action,
      student,
      studentName,
      timestamp: new Date(),
      details,
      meta,
    });
  } catch (err) {
    console.error('[monitoring] audit write failed:', err.message);
    return null;
  }
}

/**
 * Derive and persist the student's live proctoring state.
 */
export async function updateStudentProctorState(student, severity, { online = true } = {}) {
  if (!student) return null;

  if (!online || student.status === 'disconnected') {
    student.proctorState = 'DISCONNECTED';
  } else if (student.status === 'approved' && student.monitoringStatus === 'active') {
    student.proctorState = severityToProctorState(severity);
    if (student.proctorState === 'WARNING' && severity === 'LOW') {
      student.proctorState = 'MONITORING';
    }
  } else if (student.online) {
    student.proctorState = 'ONLINE';
  } else {
    student.proctorState = 'DISCONNECTED';
  }

  await student.save();
  return student;
}

/**
 * Record a warning (lower-severity monitoring event).
 */
export async function recordWarning({ student, type, message, severity, screenshot = '', emit }) {
  const normalized = normalizeType(type);
  const sev = resolveSeverity(normalized, severity);
  const text = message || `${humanize(normalized)} detected for ${student.name}`;

  const warning = await Warning.create({
    student: student._id,
    studentId: student.studentId,
    studentName: student.name,
    type: normalized,
    severity: sev,
    message: text,
  });

  student.warningCount += 1;
  student.lastActivity = new Date();
  student.lastActivityType = normalized;
  student.lastSeen = new Date();
  await student.save();

  await ExamSession.updateOne(
    { studentId: student.studentId, status: 'in-progress' },
    { $inc: { warnings: 1, warningEvents: 1 } }
  );

  const sessionId = await resolveSessionId(student.studentId);

  await ActivityLog.create({
    student: student._id,
    studentId: student.studentId,
    studentName: student.name,
    type: 'WARNING_RAISED',
    message: text,
    meta: { severity: sev, type: normalized, screenshot },
  });

  await addTimelineEntry({
    student: student._id,
    studentId: student.studentId,
    studentName: student.name,
    session: sessionId,
    event: TIMELINE_EVENTS.WARNING,
    category: 'WARNING',
    severity: sev,
  });

  await updateStudentProctorState(student, sev);

  if (emit) {
    emit.newWarning(warning.toObject());
    emit.studentStatusUpdate({
      studentId: student.studentId,
      studentName: student.name,
      proctorState: student.proctorState,
      warningCount: student.warningCount,
      violationCount: student.violationCount,
    });
    emit.studentUpdated(student.toObject());
    await emit.pushStats();
  }

  return warning;
}

/**
 * Record a violation with optional screenshot evidence and audit trail.
 */
export async function recordViolation({
  student,
  type,
  message,
  severity,
  screenshot = '',
  payload = {},
  emit,
}) {
  const normalized = normalizeType(type);
  const sev = resolveSeverity(normalized, severity);
  const text = message || payload.message || `${humanize(normalized)} detected for ${student.name}`;

  let evidencePath = screenshot;
  if (!evidencePath && payload.image) {
    evidencePath = persistEvidence(payload, student.studentId, normalized);
  }

  const sessionId = await resolveSessionId(student.studentId);

  if (payload.image || evidencePath) {
    const shot = await saveViolationScreenshot({
      student,
      sessionId,
      eventType: normalized,
      image: payload.image,
      screenshotPath: evidencePath,
    });
    if (shot?.screenshotPath) evidencePath = shot.screenshotPath;
  }

  const violation = await Violation.create({
    student: student._id,
    studentId: student.studentId,
    studentName: student.name,
    session: sessionId,
    type: normalized,
    severity: sev,
    message: text,
    screenshot: evidencePath,
    timestamp: new Date(),
  });

  student.violationCount += 1;
  student.lastActivity = new Date();
  student.lastActivityType = normalized;
  student.lastSeen = new Date();
  if (evidencePath) {
    student.lastScreenshot = evidencePath;
    student.lastScreenshotAt = new Date();
  }
  await student.save();

  await ExamSession.updateOne(
    { studentId: student.studentId, status: 'in-progress' },
    { $inc: { violations: 1 } }
  );

  await refreshSessionRisk(student.studentId);

  await writeViolationAudit({
    action: 'VIOLATION_RECORDED',
    student: student.studentId,
    studentName: student.name,
    details: text,
    meta: { type: normalized, severity: sev, screenshot: evidencePath },
  });

  await auditLog(null, 'VIOLATION_RECORDED', {
    target: student.studentId,
    detail: text,
    meta: { type: normalized, severity: sev },
  });

  await ActivityLog.create({
    student: student._id,
    studentId: student.studentId,
    studentName: student.name,
    type: 'VIOLATION_RECORDED',
    message: text,
    meta: { severity: sev, type: normalized, screenshot: evidencePath },
  });

  const timelineEvent = {
    TAB_SWITCH: TIMELINE_EVENTS.TAB_SWITCH,
    FULLSCREEN_EXIT: TIMELINE_EVENTS.FULLSCREEN_EXIT,
    FACE_NOT_DETECTED: TIMELINE_EVENTS.FACE_MISSING,
    MULTIPLE_FACES: TIMELINE_EVENTS.MULTIPLE_FACES,
  }[normalized] || text;

  await addTimelineEntry({
    student: student._id,
    studentId: student.studentId,
    studentName: student.name,
    session: sessionId,
    event: timelineEvent,
    category: 'VIOLATION',
    severity: sev,
  });

  await updateStudentProctorState(student, sev);

  if (emit) {
    emit.newViolation(violation.toObject());
    emit.violationAdded({ violation: violation.toObject(), sessionId });
    emit.studentStatusUpdate({
      studentId: student.studentId,
      studentName: student.name,
      proctorState: student.proctorState,
      warningCount: student.warningCount,
      violationCount: student.violationCount,
    });
    emit.studentUpdated(student.toObject());
    await emit.pushStats();
  }

  return violation;
}

/**
 * Unified handler for student monitoring socket events.
 */
export async function handleMonitoringSignal({ student, eventName, payload = {}, emit }) {
  const typeMap = {
    'warning-detected': payload.type || 'SUSPICIOUS_ACTIVITY',
    'violation-detected': payload.type || 'SUSPICIOUS_ACTIVITY',
    'face-missing': 'FACE_NOT_DETECTED',
    'multiple-faces': 'MULTIPLE_FACES',
    'tab-switch': 'TAB_SWITCH',
    'fullscreen-exit': 'FULLSCREEN_EXIT',
  };

  const type = typeMap[eventName] || payload.type || 'SUSPICIOUS_ACTIVITY';
  const normalized = normalizeType(type);
  const config = VIOLATION_CONFIG[normalized] || { severity: 'MEDIUM', asWarning: false };
  const evidencePath = persistEvidence(payload, student.studentId, normalized);

  if (config.asWarning) {
    return recordWarning({
      student,
      type: normalized,
      message: payload.message,
      severity: payload.severity || config.severity,
      screenshot: evidencePath,
      emit,
    });
  }

  return recordViolation({
    student,
    type: normalized,
    message: payload.message,
    severity: payload.severity || config.severity,
    screenshot: evidencePath,
    payload,
    emit,
  });
}

/**
 * Query violations with optional filters.
 */
export async function listViolations({ studentId, type, severity, today, limit = 200 } = {}) {
  const filter = {};
  if (studentId) filter.studentId = studentId;
  if (type) filter.type = type;
  if (severity) filter.severity = severity;
  if (today === 'true' || today === true) {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    filter.timestamp = { $gte: start };
  }

  return Violation.find(filter)
    .sort({ timestamp: -1 })
    .limit(Math.min(Number(limit) || 200, 1000))
    .lean();
}

/**
 * Monitoring summary stats for the live warning panel.
 */
export async function getMonitoringStats() {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [totalWarnings, totalViolations, activeMonitoring, criticalAlerts] = await Promise.all([
    Warning.countDocuments({ createdAt: { $gte: startOfDay } }),
    Violation.countDocuments({ timestamp: { $gte: startOfDay } }),
    Student.countDocuments({ proctorState: 'MONITORING' }),
    Violation.countDocuments({
      severity: { $in: ['HIGH', 'CRITICAL'] },
      timestamp: { $gte: startOfDay },
    }),
  ]);

  return { totalWarnings, totalViolations, activeMonitoring, criticalAlerts };
}

export default {
  VIOLATION_CONFIG,
  recordWarning,
  recordViolation,
  handleMonitoringSignal,
  listViolations,
  getMonitoringStats,
  updateStudentProctorState,
  writeViolationAudit,
  persistEvidence,
};
