import {
  Student,
  FaceEvent,
} from '../models/index.js';
import { saveBase64Image } from './storage.service.js';
import { recordWarning, handleMonitoringSignal } from './monitoring.service.js';
import { verifyIdentity } from './identity.service.js';
import { addTimelineEntry, TIMELINE_EVENTS } from './timeline.service.js';
import { getActiveSession } from './session.service.js';

function persistScreenshot(payload, studentId, eventType) {
  if (payload.screenshot) return payload.screenshot;
  if (payload.image) {
    const saved = saveBase64Image(payload.image, { studentId, eventType });
    return saved.publicUrl;
  }
  return '';
}

async function saveFaceEvent({
  student,
  eventType,
  faceCount = 0,
  facePresent = false,
  confidenceScore = 0,
  screenshot = '',
  message = '',
}) {
  const session = await getActiveSession(student.studentId);
  const doc = await FaceEvent.create({
    student: student._id,
    studentId: student.studentId,
    studentName: student.name,
    eventType,
    faceCount,
    facePresent,
    confidenceScore,
    screenshot,
    message,
    timestamp: new Date(),
  });

  if (screenshot && session) {
    student.lastScreenshot = screenshot;
    student.lastScreenshotAt = new Date();
    await student.save();
  }

  return doc.toObject();
}

function buildAlert(eventDoc, student, extra = {}) {
  return {
    ...eventDoc,
    studentId: student.studentId,
    studentName: student.name,
    faceStatus: eventDoc.eventType,
    verificationStatus: student.verificationStatus,
    confidenceScore: eventDoc.confidenceScore,
    ...extra,
  };
}

function buildVerificationPayload(record, student) {
  return {
    studentId: student.studentId,
    studentName: student.name,
    status: record.status,
    verificationStatus: record.status,
    confidenceScore: record.similarityScore,
    similarityScore: record.similarityScore,
    referenceImage: record.referenceImage,
    liveImage: record.liveImage,
    message: record.message,
    verifiedAt: record.verifiedAt,
  };
}

/**
 * Process face monitoring socket events from the student client.
 */
export async function handleFaceEvent({ student, eventName, payload = {}, emit }) {
  const faceCount = Number(payload.faceCount ?? payload.count ?? 0);
  const confidence = Number(payload.confidence ?? payload.confidenceScore ?? 0);
  const now = new Date();

  student.lastFaceCount = faceCount;
  student.lastFaceCheckAt = now;

  if (eventName === 'face-detected') {
    student.facePresent = true;
    student.faceStatus = 'PRESENT';
    await student.save();

    const score = confidence || 92;
    const screenshot = persistScreenshot(payload, student.studentId, 'FACE_DETECTED');

    const eventDoc = await saveFaceEvent({
      student,
      eventType: 'FACE_DETECTED',
      faceCount: 1,
      facePresent: true,
      confidenceScore: score,
      screenshot,
      message: 'Face detected',
    });

    const alert = buildAlert(eventDoc, student, { facePresent: true, faceCount: 1 });
    if (emit) {
      emit.newFaceAlert(alert);
      emit.faceDetected(alert);
      emit.studentStatusUpdate({
        studentId: student.studentId,
        studentName: student.name,
        facePresent: true,
        faceCount: 1,
        faceStatus: 'PRESENT',
        verificationStatus: student.verificationStatus,
        confidenceScore: student.lastVerificationScore || score,
      });
    }
    return alert;
  }

  if (eventName === 'face-missing') {
    student.facePresent = false;
    student.faceStatus = 'MISSING';
    await student.save();

    const screenshot = persistScreenshot(payload, student.studentId, 'FACE_MISSING');
    const message = payload.message || 'Face not detected in webcam';

    const warning = await recordWarning({
      student,
      type: 'FACE_NOT_DETECTED',
      message,
      severity: 'MEDIUM',
      screenshot,
      emit,
    });

    const eventDoc = await saveFaceEvent({
      student,
      eventType: 'FACE_MISSING',
      faceCount: 0,
      facePresent: false,
      confidenceScore: 0,
      screenshot,
      message,
    });

    await addTimelineEntry({
      student: student._id,
      studentId: student.studentId,
      studentName: student.name,
      event: TIMELINE_EVENTS.FACE_MISSING,
      category: 'WARNING',
      severity: 'MEDIUM',
    });

    const alert = buildAlert(eventDoc, student, {
      facePresent: false,
      warningId: warning?._id,
    });

    if (emit) {
      emit.newFaceAlert(alert);
      emit.faceMissing(alert);
      emit.studentStatusUpdate({
        studentId: student.studentId,
        studentName: student.name,
        facePresent: false,
        faceStatus: 'MISSING',
        verificationStatus: student.verificationStatus,
      });
    }
    return alert;
  }

  if (eventName === 'multiple-faces') {
    student.facePresent = true;
    student.faceStatus = 'MULTIPLE';
    await student.save();

    const screenshot = persistScreenshot(payload, student.studentId, 'MULTIPLE_FACES');
    await handleMonitoringSignal({
      student,
      eventName: 'multiple-faces',
      payload: { ...payload, faceCount, screenshot, image: payload.image },
      emit,
    });

    const eventDoc = await saveFaceEvent({
      student,
      eventType: 'MULTIPLE_FACES',
      faceCount,
      facePresent: true,
      confidenceScore: confidence || 40,
      screenshot,
      message: payload.message || `${faceCount} faces detected`,
    });

    const alert = buildAlert(eventDoc, student, { facePresent: true, faceCount });
    if (emit) {
      emit.newFaceAlert(alert);
      emit.multipleFaces(alert);
      emit.studentStatusUpdate({
        studentId: student.studentId,
        studentName: student.name,
        facePresent: true,
        faceCount,
        faceStatus: 'MULTIPLE',
        verificationStatus: student.verificationStatus,
      });
    }
    return alert;
  }

  return null;
}

/**
 * Process identity verification from student (identity-verified / identity-verify).
 */
export async function handleIdentityVerified({ student, payload = {}, emit }) {
  const record = await verifyIdentity({
    student,
    image: payload.image,
    faceCount: Number(payload.faceCount) || 1,
  });

  const eventDoc = await saveFaceEvent({
    student,
    eventType: 'IDENTITY_VERIFIED',
    faceCount: record.faceCount,
    facePresent: true,
    confidenceScore: record.similarityScore,
    screenshot: record.liveImage,
    message: record.message,
  });

  await addTimelineEntry({
    student: student._id,
    studentId: student.studentId,
    studentName: student.name,
    event: `Identity ${record.status}`,
    category: 'SYSTEM',
    severity: record.status === 'VERIFIED' ? 'INFO' : 'HIGH',
  });

  const verificationPayload = buildVerificationPayload(record, student);
  if (emit) {
    emit.verificationStatus(verificationPayload);
    emit.identityUpdate(record);
    emit.newFaceAlert(buildAlert(eventDoc, student, verificationPayload));
    emit.studentUpdated(
      (await Student.findOne({ studentId: student.studentId }))?.toObject()
    );
  }

  return { record, eventDoc };
}

export async function listFaceEvents({ studentId, eventType, limit = 200 } = {}) {
  const filter = {};
  if (studentId) filter.studentId = studentId;
  if (eventType) filter.eventType = eventType;
  return FaceEvent.find(filter)
    .sort({ timestamp: -1 })
    .limit(Math.min(Number(limit) || 200, 1000))
    .lean();
}

export async function getFaceMonitoringSnapshot() {
  const students = await Student.find({ status: 'approved' }).lean();
  const recentEvents = await FaceEvent.find()
    .sort({ timestamp: -1 })
    .limit(100)
    .lean();

  return students.map((s) => ({
    studentId: s.studentId,
    studentName: s.name,
    faceStatus: s.faceStatus || (s.facePresent ? 'PRESENT' : 'UNKNOWN'),
    facePresent: s.facePresent,
    faceCount: s.lastFaceCount,
    verificationStatus: s.verificationStatus || 'PENDING',
    confidenceScore: s.lastVerificationScore || 0,
    lastFaceCheckAt: s.lastFaceCheckAt,
    lastVerifiedAt: s.lastVerifiedAt,
  }));
}

export default {
  handleFaceEvent,
  handleIdentityVerified,
  listFaceEvents,
  getFaceMonitoringSnapshot,
};
