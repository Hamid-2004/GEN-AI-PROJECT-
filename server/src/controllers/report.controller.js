import {
  ExamSession,
  Student,
  Warning,
  AiViolation,
  Violation,
  Recording,
  ActivityLog,
  Screenshot,
  Timeline,
  Report,
} from '../models/index.js';
import { generateReportPdf } from '../services/pdf.service.js';
import { computeViolationRisk } from '../services/risk.service.js';
import { auditLog } from '../services/audit.service.js';
import { endMonitoringSession } from '../services/session.service.js';

function isObjectId(value) {
  return /^[0-9a-fA-F]{24}$/.test(value || '');
}

async function findStudent(idOrStudentId) {
  const or = [{ studentId: idOrStudentId }];
  if (isObjectId(idOrStudentId)) or.push({ _id: idOrStudentId });
  return Student.findOne({ $or: or }).lean();
}

/**
 * Assembles the full report data set for a student (shared by JSON and PDF).
 */
async function buildReport(studentParam) {
  const student = await findStudent(studentParam);
  if (!student) return null;

  const sid = student.studentId;

  const [session, warnings, violations, aiViolations, recordings, logs, screenshots, timeline] =
    await Promise.all([
      ExamSession.findOne({ studentId: sid }).sort({ startedAt: -1 }).lean(),
      Warning.find({ studentId: sid }).sort({ createdAt: -1 }).lean(),
      Violation.find({ studentId: sid }).sort({ timestamp: -1 }).lean(),
      AiViolation.find({ studentId: sid }).sort({ createdAt: -1 }).lean(),
      Recording.find({ studentId: sid }).sort({ createdAt: -1 }).lean(),
      ActivityLog.find({ studentId: sid }).sort({ createdAt: 1 }).lean(),
      Screenshot.find({ studentId: sid }).sort({ timestamp: -1 }).lean(),
      Timeline.find({ studentId: sid }).sort({ timestamp: 1 }).lean(),
    ]);

  const websitesVisited = session?.websitesVisited?.length
    ? session.websitesVisited
    : [...new Set(logs.filter((l) => l.meta?.url).map((l) => l.meta.url))];

  const tabSwitches = session?.tabSwitches ?? logs.filter((l) => l.type === 'TAB_SWITCH').length;
  const focusLoss = session?.focusLossEvents ?? logs.filter((l) => l.type === 'FOCUS_LOST').length;
  const browserSwitches = logs.filter((l) => l.type === 'BROWSER_SWITCH').length;

  const risk = computeViolationRisk(violations.length);

  return {
    student: {
      name: student.name,
      email: student.email,
      studentId: student.studentId,
      ipAddress: student.ipAddress,
      deviceName: student.deviceName,
      os: student.os,
      loginTime: session?.loginTime || student.loginTime,
      logoutTime: session?.logoutTime || session?.endedAt,
      examStartedAt: student.examStartedAt,
    },
    session: session
      ? {
          ...session,
          duration: session.durationSeconds,
          recordingPath: session.recordingPath || recordings[0]?.filePath || recordings[0]?.path || '',
        }
      : null,
    activity: {
      websitesVisited,
      tabSwitches,
      browserSwitches,
      focusLossEvents: focusLoss,
      warningEvents: warnings.length,
      violationEvents: violations.length,
      aiViolations: aiViolations.length,
    },
    risk,
    warnings,
    violations,
    aiViolations,
    recordings: recordings.map((r) => ({
      id: r._id,
      path: r.filePath || r.path,
      fileName: r.fileName || r.recordingName,
      durationSeconds: r.durationSeconds,
      status: r.status,
      startedAt: r.startedAt,
      endedAt: r.endedAt,
    })),
    screenshots: screenshots.map((s) => ({
      id: s._id,
      url: s.screenshotPath,
      eventType: s.eventType,
      timestamp: s.timestamp,
    })),
    timeline,
    generatedAt: new Date(),
  };
}

export async function getReport(req, res) {
  const report = await buildReport(req.params.studentId);
  if (!report) return res.status(404).json({ message: 'Student not found' });
  res.json(report);
}

export async function getReportById(req, res) {
  const saved = await Report.findById(req.params.id).lean();
  if (!saved) return res.status(404).json({ message: 'Report not found' });

  const full = await buildReport(saved.studentId);
  if (!full) return res.status(404).json({ message: 'Student not found' });

  res.json({ ...full, savedReport: saved });
}

export async function listReports(req, res) {
  const { q, riskLevel } = req.query;
  const filter = {};
  if (riskLevel) filter.riskLevel = riskLevel;
  if (q) {
    filter.$or = [
      { studentName: new RegExp(q, 'i') },
      { studentId: new RegExp(q, 'i') },
      { studentEmail: new RegExp(q, 'i') },
    ];
  }
  const reports = await Report.find(filter).sort({ generatedAt: -1 }).lean();
  res.json(reports);
}

export async function downloadReport(req, res) {
  const report = await Report.findById(req.params.id).lean();
  if (!report) return res.status(404).json({ message: 'Report not found' });
  await auditLog(req.admin, 'REPORT_DOWNLOAD', {
    target: report.studentId,
    detail: `Downloaded report ${report.fileName}`,
  });
  res.json({ url: report.filePath, fileName: report.fileName });
}

export async function generateReport(req, res) {
  const student = await findStudent(req.params.studentId);
  if (!student) return res.status(404).json({ message: 'Student not found' });

  const io = req.app.get('io');
  const emit = req.app.get('socketHandlers')?.emit;

  await endMonitoringSession(student.studentId, { emit });

  const report = await buildReport(req.params.studentId);
  if (!report) return res.status(404).json({ message: 'Student not found' });

  const { publicUrl, fileName } = await generateReportPdf(report);

  const doc = await Report.create({
    student: student._id,
    studentId: report.student.studentId,
    studentName: report.student.name,
    studentEmail: report.student.email,
    session: report.session?._id,
    filePath: publicUrl,
    fileName,
    examDurationSeconds: report.session?.durationSeconds || 0,
    warningCount: report.warnings.length,
    violationCount: report.violations.length,
    aiViolationCount: report.aiViolations.length,
    tabSwitches: report.activity.tabSwitches,
    browserSwitches: report.activity.browserSwitches,
    focusLossEvents: report.activity.focusLossEvents,
    screenshotCount: report.screenshots.length,
    recordingCount: report.recordings.length,
    riskScore: report.risk.score,
    riskLevel: report.risk.level,
  });

  await auditLog(req.admin, 'REPORT_GENERATED', {
    target: report.student.studentId,
    detail: `Generated PDF report for ${report.student.name}`,
    meta: { riskScore: report.risk.score, riskLevel: report.risk.level },
  });

  if (io) {
    const payload = doc.toObject();
    io.to('admins').emit('report-generated', payload);
    io.to('admins').emit('report-ready', payload);
    emit?.reportGenerated?.(payload);
  }

  res.status(201).json(doc.toObject());
}
