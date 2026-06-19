import {
  ExamSession,
  Student,
  Screenshot,
  Violation,
  Warning,
  Recording,
  Timeline,
} from '../models/index.js';
import { computeViolationRisk } from './risk.service.js';
import { saveBase64Image } from './storage.service.js';

/**
 * Returns the active in-progress session for a student, if any.
 */
export async function getActiveSession(studentId) {
  return ExamSession.findOne({ studentId, status: 'in-progress' });
}

/**
 * Start a monitoring session when a student is approved.
 */
export async function startMonitoringSession(student, { emit } = {}) {
  const now = new Date();
  const loginTime = student.loginTime || student.connectionTime || now;

  let session = await getActiveSession(student.studentId);
  if (!session) {
    session = await ExamSession.create({
      student: student._id,
      studentId: student.studentId,
      studentName: student.name,
      studentEmail: student.email,
      ipAddress: student.ipAddress,
      loginTime,
      startedAt: now,
      status: 'in-progress',
      warnings: 0,
      violations: 0,
      screenshots: 0,
      warningEvents: 0,
      riskScore: 0,
      riskLevel: 'SAFE',
    });
  } else {
    session.loginTime = loginTime;
    session.startedAt = session.startedAt || now;
    session.status = 'in-progress';
    await session.save();
  }

  const payload = session.toObject();
  if (emit?.sessionStarted) emit.sessionStarted(payload);
  return session;
}

/**
 * Finalize a monitoring session (exam end or disconnect).
 */
export async function endMonitoringSession(studentId, { reason = 'completed', emit } = {}) {
  const session = await getActiveSession(studentId);
  if (!session) return null;

  const now = new Date();
  session.logoutTime = now;
  session.endedAt = now;
  session.status = reason === 'terminated' ? 'terminated' : 'completed';
  session.durationSeconds = Math.round((now - new Date(session.startedAt || session.loginTime || now)) / 1000);

  const [warnings, violations, screenshots, recording] = await Promise.all([
    Warning.countDocuments({ studentId, createdAt: { $gte: session.startedAt } }),
    Violation.countDocuments({ studentId, timestamp: { $gte: session.startedAt } }),
    Screenshot.countDocuments({ studentId, timestamp: { $gte: session.startedAt } }),
    Recording.findOne({ studentId, status: 'completed' }).sort({ endedAt: -1 }),
  ]);

  session.warnings = warnings;
  session.warningEvents = warnings;
  session.violations = violations;
  session.screenshots = screenshots;
  session.screenshotCount = screenshots;

  if (recording) {
    session.recording = recording._id;
    session.recordingPath = recording.filePath || recording.path || '';
  }

  const risk = computeViolationRisk(violations);
  session.riskScore = risk.score;
  session.riskLevel = risk.level;
  await session.save();

  const payload = session.toObject();
  if (emit?.sessionEnded) emit.sessionEnded(payload);
  return session;
}

/**
 * Persist a violation screenshot under uploads/screenshots and link to session.
 */
export async function saveViolationScreenshot({ student, sessionId, eventType, image, screenshotPath }) {
  let publicUrl = screenshotPath || '';
  let fileName = '';
  let sizeBytes = 0;

  if (image && !publicUrl) {
    const saved = saveBase64Image(image, { studentId: student.studentId, eventType });
    publicUrl = saved.publicUrl;
    fileName = saved.fileName;
    sizeBytes = saved.sizeBytes;
  }

  if (!publicUrl) return null;

  const shot = await Screenshot.create({
    student: student._id,
    studentId: student.studentId,
    studentName: student.name,
    session: sessionId,
    screenshotPath: publicUrl,
    fileName,
    eventType,
    sizeBytes,
    timestamp: new Date(),
  });

  if (sessionId) {
    await ExamSession.updateOne(
      { _id: sessionId },
      { $inc: { screenshots: 1, screenshotCount: 1 } }
    );
  }

  return shot.toObject();
}

/**
 * Recalculate and persist session risk from violation count.
 */
export async function refreshSessionRisk(studentId) {
  const session = await getActiveSession(studentId);
  if (!session) return null;

  const violations = await Violation.countDocuments({
    studentId,
    timestamp: { $gte: session.startedAt || session.loginTime },
  });

  session.violations = violations;
  const risk = computeViolationRisk(violations);
  session.riskScore = risk.score;
  session.riskLevel = risk.level;
  await session.save();
  return { session: session.toObject(), risk };
}

/**
 * Build a full session detail payload for the admin dashboard.
 */
export async function buildSessionDetail(sessionId) {
  const session = await ExamSession.findById(sessionId).lean();
  if (!session) return null;

  const sid = session.studentId;
  const [student, warnings, violations, screenshots, timeline, recording] = await Promise.all([
    Student.findOne({ studentId: sid }).lean(),
    Warning.find({ studentId: sid }).sort({ createdAt: -1 }).lean(),
    Violation.find({ studentId: sid }).sort({ timestamp: -1 }).lean(),
    Screenshot.find({ studentId: sid }).sort({ timestamp: -1 }).lean(),
    Timeline.find({ studentId: sid }).sort({ timestamp: 1 }).lean(),
    session.recording
      ? Recording.findById(session.recording).lean()
      : Recording.findOne({ studentId: sid }).sort({ createdAt: -1 }).lean(),
  ]);

  const risk = computeViolationRisk(violations.length);

  return {
    session: {
      ...session,
      duration: session.durationSeconds,
      recordingPath: session.recordingPath || recording?.filePath || recording?.path || '',
    },
    student,
    warnings,
    violations,
    screenshots,
    timeline,
    recording,
    risk,
  };
}

export default {
  getActiveSession,
  startMonitoringSession,
  endMonitoringSession,
  saveViolationScreenshot,
  refreshSessionRisk,
  buildSessionDetail,
};
