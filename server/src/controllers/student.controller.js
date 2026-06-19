import { Student } from '../models/index.js';
import { getDashboardStats } from '../services/stats.service.js';
import { auditLog } from '../services/audit.service.js';

export async function listStudents(req, res) {
  const { status } = req.query;
  const filter = {};
  if (status) filter.status = status;
  const students = await Student.find(filter).sort({ updatedAt: -1 }).lean();
  res.json(students);
}

export async function getPendingRequests(req, res) {
  const students = await Student.find({ status: 'pending' })
    .sort({ connectionTime: -1 })
    .lean();
  res.json(students);
}

export async function getActiveStudents(req, res) {
  const students = await Student.find({ status: 'approved' })
    .sort({ approvedAt: -1 })
    .lean();
  res.json(students);
}

export async function getStudent(req, res) {
  const student = await Student.findById(req.params.id).lean();
  if (!student) return res.status(404).json({ message: 'Student not found' });
  res.json(student);
}

export async function getStats(req, res) {
  const stats = await getDashboardStats();
  res.json(stats);
}

export async function approveStudent(req, res) {
  const handler = req.app.get('socketHandlers');
  const result = await handler.approveStudent(req.params.id, req.admin?.name);
  if (!result) return res.status(404).json({ message: 'Student not found' });
  await auditLog(req.admin, 'APPROVE_STUDENT', {
    target: result.studentId,
    detail: `Approved ${result.name}`,
  });
  res.json(result);
}

export async function rejectStudent(req, res) {
  const handler = req.app.get('socketHandlers');
  const reason = req.body?.reason || 'Rejected by administrator';
  const result = await handler.rejectStudent(req.params.id, reason, req.admin?.name);
  if (!result) return res.status(404).json({ message: 'Student not found' });
  await auditLog(req.admin, 'REJECT_STUDENT', {
    target: result.studentId,
    detail: `Rejected ${result.name} (${reason})`,
  });
  res.json(result);
}
