import { Assignment, Exam, Student } from '../models/index.js';
import { auditLog } from '../services/audit.service.js';

export async function listAssignments(req, res) {
  const { examId, studentId } = req.query;
  const filter = {};
  if (examId) filter.exam = examId;
  if (studentId) filter.studentId = studentId;
  const assignments = await Assignment.find(filter).sort({ createdAt: -1 }).lean();
  res.json(assignments);
}

export async function assignStudent(req, res) {
  const { examId, studentId } = req.body;
  if (!examId || !studentId) {
    return res.status(400).json({ message: 'examId and studentId are required' });
  }

  const exam = await Exam.findById(examId);
  if (!exam) return res.status(404).json({ message: 'Exam not found' });

  const student = await Student.findOne({ studentId });

  try {
    const assignment = await Assignment.create({
      exam: exam._id,
      examName: exam.examName,
      student: student?._id,
      studentId,
      studentName: student?.name || studentId,
      studentEmail: student?.email || '',
      status: 'assigned',
      assignedBy: req.admin?.name,
    });
    await auditLog(req.admin, 'ASSIGN_STUDENT', {
      target: studentId,
      detail: `Assigned ${studentId} to ${exam.examName}`,
    });
    res.status(201).json(assignment.toObject());
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'Student already assigned to this exam' });
    }
    throw err;
  }
}

export async function updateAssignment(req, res) {
  const { status } = req.body;
  const assignment = await Assignment.findByIdAndUpdate(
    req.params.id,
    status ? { status } : {},
    { new: true }
  );
  if (!assignment) return res.status(404).json({ message: 'Assignment not found' });
  res.json(assignment.toObject());
}

export async function unassignStudent(req, res) {
  const assignment = await Assignment.findByIdAndDelete(req.params.id);
  if (!assignment) return res.status(404).json({ message: 'Assignment not found' });
  await auditLog(req.admin, 'UNASSIGN_STUDENT', {
    target: assignment.studentId,
    detail: `Unassigned from ${assignment.examName}`,
  });
  res.json({ message: 'Assignment removed', id: assignment._id });
}
