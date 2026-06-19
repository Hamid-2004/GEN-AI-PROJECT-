import { logger } from '../services/logger.service.js';
import Student from '../models/Student.js';
import ExamSession from '../models/ExamSession.js';
import Warning from '../models/Warning.js';
import Violation from '../models/Violation.js';
import ActivityLog from '../models/ActivityLog.js';
import Recording from '../models/Recording.js';
import AiDetection from '../models/AiDetection.js';
import FaceEvent from '../models/FaceEvent.js';

const COMPOUND_INDEXES = [
  { model: Student, spec: { status: 1, proctorState: 1 }, name: 'status_proctorState' },
  { model: Student, spec: { monitoringStatus: 1, status: 1 }, name: 'monitoringStatus_status' },
  { model: ExamSession, spec: { studentId: 1, status: 1 }, name: 'studentId_status' },
  { model: ExamSession, spec: { status: 1, startedAt: -1 }, name: 'status_startedAt' },
  { model: Warning, spec: { createdAt: -1 }, name: 'createdAt_desc' },
  { model: Warning, spec: { severity: 1, createdAt: -1 }, name: 'severity_createdAt' },
  { model: Warning, spec: { studentId: 1, createdAt: -1 }, name: 'studentId_createdAt' },
  { model: Violation, spec: { severity: 1, timestamp: -1 }, name: 'severity_timestamp' },
  { model: Violation, spec: { studentId: 1, timestamp: -1 }, name: 'studentId_timestamp' },
  { model: Violation, spec: { type: 1, timestamp: -1 }, name: 'type_timestamp' },
  { model: ActivityLog, spec: { createdAt: -1 }, name: 'createdAt_desc' },
  { model: ActivityLog, spec: { type: 1, createdAt: -1 }, name: 'type_createdAt' },
  { model: Recording, spec: { studentId: 1, status: 1 }, name: 'studentId_status' },
  { model: AiDetection, spec: { studentId: 1, timestamp: -1 }, name: 'studentId_timestamp' },
  { model: AiDetection, spec: { riskLevel: 1, timestamp: -1 }, name: 'riskLevel_timestamp' },
  { model: FaceEvent, spec: { studentId: 1, timestamp: -1 }, name: 'studentId_timestamp' },
];

export async function ensurePerformanceIndexes() {
  const results = [];
  for (const { model, spec, name } of COMPOUND_INDEXES) {
    try {
      await model.collection.createIndex(spec, { name, background: true });
      results.push({ model: model.modelName, name, ok: true });
    } catch (err) {
      if (err.code === 85 || err.codeName === 'IndexOptionsConflict') {
        results.push({ model: model.modelName, name, ok: true, note: 'exists' });
      } else {
        logger.warn('indexes', `Failed to create ${model.modelName}.${name}: ${err.message}`);
        results.push({ model: model.modelName, name, ok: false, error: err.message });
      }
    }
  }
  logger.info('indexes', `Performance indexes ensured (${results.filter((r) => r.ok).length}/${results.length})`);
  return results;
}

export default ensurePerformanceIndexes;
