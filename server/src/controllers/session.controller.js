import { buildSessionDetail } from '../services/session.service.js';
import { ExamSession } from '../models/index.js';

export async function listSessions(req, res) {
  const { status, studentId } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (studentId) filter.studentId = studentId;

  const sessions = await ExamSession.find(filter).sort({ startedAt: -1 }).lean();
  res.json(
    sessions.map((s) => ({
      ...s,
      duration: s.durationSeconds,
    }))
  );
}

export async function getSession(req, res) {
  const detail = await buildSessionDetail(req.params.id);
  if (!detail) return res.status(404).json({ message: 'Session not found' });
  res.json(detail);
}
