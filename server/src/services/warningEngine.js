import { Warning, ActivityLog } from '../models/index.js';

/**
 * Warning Engine
 * --------------
 * Decides whether a monitoring event should raise a warning, and at what
 * severity, applying escalation rules:
 *
 *   LOW    -> focus loss, window blur, idle
 *   MEDIUM -> repeated tab switches (>= TAB_SWITCH_THRESHOLD in a session),
 *             window minimize, app switch, multi-monitor
 *   HIGH   -> AI tool usage (handled separately), repeated violations
 *             (>= REPEAT_THRESHOLD total warnings)
 */
const TAB_SWITCH_THRESHOLD = 3;
const REPEAT_THRESHOLD = 5;

const BASE = {
  FOCUS_LOST: { type: 'FOCUS_LOSS', severity: 'LOW' },
  WINDOW_BLUR: { type: 'WINDOW_BLUR', severity: 'LOW' },
  IDLE: { type: 'IDLE', severity: 'LOW' },
  WINDOW_MINIMIZED: { type: 'WINDOW_MINIMIZE', severity: 'MEDIUM' },
  APP_SWITCH: { type: 'APP_SWITCH', severity: 'MEDIUM' },
  MULTI_MONITOR: { type: 'MULTI_MONITOR', severity: 'MEDIUM' },
  UNAUTHORIZED_WEBSITE: { type: 'UNAUTHORIZED_WEBSITE', severity: 'MEDIUM' },
  TAB_SWITCH: { type: 'TAB_SWITCH', severity: 'LOW' },
};

/**
 * Evaluate a canonical log type for a student and create a Warning when the
 * rules say so. Returns the created Warning (plain object) or null.
 */
export async function evaluateWarning({ student, logType, url, title }) {
  const rule = BASE[logType];
  if (!rule) return null;

  let severity = rule.severity;
  let message = `${humanize(logType)} detected for ${student.name}`;

  // Escalate repeated tab switches to MEDIUM
  if (logType === 'TAB_SWITCH') {
    const recentTabSwitches = await ActivityLog.countDocuments({
      studentId: student.studentId,
      type: 'TAB_SWITCH',
    });
    if (recentTabSwitches >= TAB_SWITCH_THRESHOLD) {
      severity = 'MEDIUM';
      message = `Repeated tab switching (${recentTabSwitches}x) by ${student.name}`;
    } else {
      // Below threshold a single tab switch is logged but not warned
      return null;
    }
  }

  // Escalate to HIGH once the student accumulates many violations
  const totalWarnings = await Warning.countDocuments({ studentId: student.studentId });
  if (totalWarnings + 1 >= REPEAT_THRESHOLD) {
    severity = 'HIGH';
    message = `${message} · repeated violations (${totalWarnings + 1})`;
  }

  const warning = await Warning.create({
    student: student._id,
    studentId: student.studentId,
    studentName: student.name,
    type: rule.type,
    severity,
    website: url,
    message,
  });

  return warning.toObject();
}

function humanize(value = '') {
  return value
    .toString()
    .replace(/[_-]/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default evaluateWarning;
