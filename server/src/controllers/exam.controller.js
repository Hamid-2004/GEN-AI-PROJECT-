import { Exam, Assignment } from '../models/index.js';
import { auditLog } from '../services/audit.service.js';

export async function listExams(req, res) {
  const { status, q } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (q) filter.$or = [{ examName: new RegExp(q, 'i') }, { courseName: new RegExp(q, 'i') }];
  const exams = await Exam.find(filter).sort({ createdAt: -1 }).lean();

  // attach assignment counts
  const withCounts = await Promise.all(
    exams.map(async (e) => ({
      ...e,
      assignedCount: await Assignment.countDocuments({ exam: e._id }),
    }))
  );
  res.json(withCounts);
}

export async function getExam(req, res) {
  const exam = await Exam.findById(req.params.id).lean();
  if (!exam) return res.status(404).json({ message: 'Exam not found' });
  const assignments = await Assignment.find({ exam: exam._id }).sort({ createdAt: -1 }).lean();
  res.json({ ...exam, assignments });
}

export async function createExam(req, res) {
  const { examName, courseName, description, durationMinutes, startTime, endTime } = req.body;
  if (!examName) return res.status(400).json({ message: 'examName is required' });

  const exam = await Exam.create({
    examName,
    courseName,
    description,
    durationMinutes: durationMinutes || 60,
    startTime: startTime ? new Date(startTime) : undefined,
    endTime: endTime ? new Date(endTime) : undefined,
    createdBy: req.admin?._id,
    createdByName: req.admin?.name,
  });

  await auditLog(req.admin, 'EXAM_CREATE', { target: exam._id.toString(), detail: examName });
  res.status(201).json(exam.toObject());
}

export async function updateExam(req, res) {
  const fields = ['examName', 'courseName', 'description', 'durationMinutes', 'status'];
  const update = {};
  fields.forEach((f) => {
    if (req.body[f] !== undefined) update[f] = req.body[f];
  });
  if (req.body.startTime !== undefined) update.startTime = req.body.startTime ? new Date(req.body.startTime) : null;
  if (req.body.endTime !== undefined) update.endTime = req.body.endTime ? new Date(req.body.endTime) : null;

  const exam = await Exam.findByIdAndUpdate(req.params.id, update, { new: true });
  if (!exam) return res.status(404).json({ message: 'Exam not found' });

  await auditLog(req.admin, 'EXAM_UPDATE', { target: exam._id.toString(), detail: exam.examName });
  res.json(exam.toObject());
}

export async function deleteExam(req, res) {
  const exam = await Exam.findByIdAndDelete(req.params.id);
  if (!exam) return res.status(404).json({ message: 'Exam not found' });
  await Assignment.deleteMany({ exam: exam._id });
  await auditLog(req.admin, 'EXAM_DELETE', { target: exam._id.toString(), detail: exam.examName });
  res.json({ message: 'Exam deleted', id: exam._id });
}
