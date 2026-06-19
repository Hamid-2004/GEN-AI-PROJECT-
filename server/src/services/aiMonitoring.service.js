import fs from 'fs';
import path from 'path';
import { AiDetection, Student } from '../models/index.js';
import { uploadsRoot } from './storage.service.js';
import config from '../config/index.js';
import {
  computeAiRisk,
  detectionRiskLevel,
  normalizeAiDetection,
  AI_RISK_WEIGHTS,
} from './aiRisk.service.js';
import { recordWarning, recordViolation } from './monitoring.service.js';
import { addTimelineEntry } from './timeline.service.js';

function ensureAiEvidenceDir(studentId) {
  const dir = path.join(uploadsRoot, 'evidence', 'ai', studentId.replace(/[^a-zA-Z0-9_-]/g, '_'));
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function persistAiEvidence(image, studentId, detectionType) {
  if (!image) return '';
  const match = /^data:(image\/\w+);base64,(.+)$/.exec(image);
  const data = match ? match[2] : image;
  if (!data) return '';

  const buffer = Buffer.from(data, 'base64');
  const dir = ensureAiEvidenceDir(studentId);
  const fileName = `${detectionType}_${Date.now()}.png`;
  const absolutePath = path.join(dir, fileName);
  fs.writeFileSync(absolutePath, buffer);
  return `/${config.uploadsDir}/evidence/ai/${studentId.replace(/[^a-zA-Z0-9_-]/g, '_')}/${fileName}`;
}

const VIOLATION_TYPES = new Set([
  'MOBILE_PHONE_DETECTED',
  'ADDITIONAL_PERSON',
  'UNAUTHORIZED_PRESENCE',
]);

const WARNING_TYPES = new Set([
  'LOOKING_LEFT',
  'LOOKING_RIGHT',
  'LOOKING_DOWN',
  'LOOKING_AWAY',
  'AWAY_FROM_SCREEN',
]);

/**
 * Process an AI vision detection from the student client.
 */
export async function handleAiDetection({ student, payload = {}, emit }) {
  const normalized = normalizeAiDetection(payload);
  const { category, detectionType } = normalized;
  const confidence = Number(payload.confidence ?? payload.confidenceScore ?? 0);
  const message = payload.message || `${detectionType.replace(/_/g, ' ')} detected`;

  const eventRisk = detectionRiskLevel(detectionType, confidence);
  const evidence = payload.evidence || persistAiEvidence(payload.image, student.studentId, detectionType);

  const doc = await AiDetection.create({
    student: student._id,
    studentId: student.studentId,
    studentName: student.name,
    category,
    detectionType,
    confidence,
    riskScore: eventRisk.points,
    riskLevel: eventRisk.level,
    evidence,
    message,
    meta: payload.meta || {},
    timestamp: new Date(),
  });

  // Update cumulative student AI risk (decay-friendly rolling sum)
  const recent = await AiDetection.find({
    studentId: student.studentId,
    timestamp: { $gte: new Date(Date.now() - 30 * 60 * 1000) },
    detectionType: { $ne: 'SCREEN_FOCUS' },
  }).lean();

  const totalPoints = recent.reduce((sum, r) => sum + (r.riskScore || 0), 0);
  const cumulative = computeAiRisk(totalPoints);

  student.aiRiskScore = cumulative.score;
  student.aiRiskLevel = cumulative.level;
  student.lastAiDetectionAt = new Date();
  student.lastAiDetectionType = detectionType;
  student.lastAiConfidence = confidence;
  if (evidence) {
    student.lastScreenshot = evidence;
    student.lastScreenshotAt = new Date();
  }
  await student.save();

  if (VIOLATION_TYPES.has(detectionType)) {
    await recordViolation({
      student,
      type: detectionType === 'MOBILE_PHONE_DETECTED' ? 'SUSPICIOUS_ACTIVITY' : 'MULTIPLE_FACES',
      message,
      severity: eventRisk.level === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
      screenshot: evidence,
      payload: { ...payload, image: payload.image },
      emit,
    });
  } else if (WARNING_TYPES.has(detectionType)) {
    await recordWarning({
      student,
      type: 'SUSPICIOUS_ACTIVITY',
      message,
      severity: eventRisk.level === 'CRITICAL' ? 'HIGH' : eventRisk.level,
      screenshot: evidence,
      emit,
    });
  }

  await addTimelineEntry({
    student: student._id,
    studentId: student.studentId,
    studentName: student.name,
    event: message,
    category: 'AI',
    severity: eventRisk.level === 'SAFE' ? 'INFO' : eventRisk.level,
  });

  const alert = {
    ...doc.toObject(),
    studentId: student.studentId,
    studentName: student.name,
    cumulativeRisk: cumulative,
  };

  if (emit) {
    emit.aiAlert(alert);
    emit.aiRiskUpdate({
      studentId: student.studentId,
      studentName: student.name,
      aiRiskScore: cumulative.score,
      aiRiskLevel: cumulative.level,
      lastDetection: detectionType,
      confidence,
    });
    emit.studentStatusUpdate({
      studentId: student.studentId,
      studentName: student.name,
      aiRiskScore: cumulative.score,
      aiRiskLevel: cumulative.level,
    });
    emit.studentUpdated(student.toObject());
    await emit.pushStats();
  }

  return alert;
}

export async function listAiDetections({ studentId, category, detectionType, riskLevel, limit = 200 } = {}) {
  const filter = {};
  if (studentId) filter.studentId = studentId;
  if (category) filter.category = category;
  if (detectionType) filter.detectionType = detectionType;
  if (riskLevel) filter.riskLevel = riskLevel;

  return AiDetection.find(filter)
    .sort({ timestamp: -1 })
    .limit(Math.min(Number(limit) || 200, 1000))
    .lean();
}

export async function getAiMonitoringBoard() {
  const [students, events, stats] = await Promise.all([
    Student.find({ status: 'approved' }).lean(),
    AiDetection.find().sort({ timestamp: -1 }).limit(100).lean(),
    AiDetection.aggregate([
      {
        $group: {
          _id: '$riskLevel',
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const riskDistribution = Object.fromEntries(stats.map((s) => [s._id, s.count]));

  const board = students.map((s) => ({
    studentId: s.studentId,
    studentName: s.name,
    aiRiskScore: s.aiRiskScore ?? 0,
    aiRiskLevel: s.aiRiskLevel ?? 'SAFE',
    lastDetection: s.lastAiDetectionType || '—',
    lastAiDetectionAt: s.lastAiDetectionAt,
    confidence: s.lastAiConfidence ?? 0,
  }));

  return { board, events, riskDistribution, weights: AI_RISK_WEIGHTS };
}

export default {
  handleAiDetection,
  listAiDetections,
  getAiMonitoringBoard,
};
