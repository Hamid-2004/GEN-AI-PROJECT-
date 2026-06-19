import {
  listFaceEvents,
  getFaceMonitoringSnapshot,
} from '../services/face.service.js';
import { IdentityVerification } from '../models/index.js';

export async function listEvents(req, res) {
  const events = await listFaceEvents(req.query);
  res.json(events);
}

export async function monitoringBoard(req, res) {
  const [students, events, verifications] = await Promise.all([
    getFaceMonitoringSnapshot(),
    listFaceEvents({ limit: 50 }),
    IdentityVerification.find().sort({ updatedAt: -1 }).limit(50).lean(),
  ]);
  res.json({ students, events, verifications });
}

export async function getStudentFaceStatus(req, res) {
  const [events, verification] = await Promise.all([
    listFaceEvents({ studentId: req.params.studentId, limit: 50 }),
    IdentityVerification.findOne({ studentId: req.params.studentId }).sort({ createdAt: -1 }).lean(),
  ]);
  res.json({ events, verification });
}
