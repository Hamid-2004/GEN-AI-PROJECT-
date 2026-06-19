import { captureReference, verifyIdentity } from '../services/identity.service.js';
import { Student, IdentityVerification } from '../models/index.js';
import { auditLog } from '../services/audit.service.js';

export async function submitReference(req, res) {
  const { studentId, image } = req.body;
  if (!studentId || !image) {
    return res.status(400).json({ message: 'studentId and image are required' });
  }

  const student = await Student.findOne({ studentId });
  if (!student) return res.status(404).json({ message: 'Student not found' });

  const record = await captureReference({ student, image });
  res.status(201).json(record);
}

export async function verifyLive(req, res) {
  const { studentId, image, faceCount } = req.body;
  if (!studentId || !image) {
    return res.status(400).json({ message: 'studentId and image are required' });
  }

  const student = await Student.findOne({ studentId });
  if (!student) return res.status(404).json({ message: 'Student not found' });

  const record = await verifyIdentity({ student, image, faceCount: Number(faceCount) || 1 });

  await auditLog(req.admin, 'FACE_VERIFICATION', {
    target: studentId,
    detail: `${student.name}: ${record.status} (${record.similarityScore}%)`,
    meta: { status: record.status, score: record.similarityScore },
  });

  res.json(record);
}

export async function getVerification(req, res) {
  const record = await IdentityVerification.findOne({ studentId: req.params.studentId })
    .sort({ createdAt: -1 })
    .lean();
  if (!record) return res.status(404).json({ message: 'No verification record' });
  res.json(record);
}

export async function listVerifications(req, res) {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const records = await IdentityVerification.find(filter).sort({ updatedAt: -1 }).limit(200).lean();
  res.json(records);
}
