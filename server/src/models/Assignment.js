import mongoose from 'mongoose';

/**
 * Links a student to an exam. A student can be assigned to many exams.
 */
const assignmentSchema = new mongoose.Schema(
  {
    exam: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', index: true },
    examName: { type: String, default: '' },

    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student' },
    studentId: { type: String, index: true },
    studentName: { type: String, default: '' },
    studentEmail: { type: String, default: '' },

    status: {
      type: String,
      enum: ['assigned', 'in-progress', 'completed', 'cancelled'],
      default: 'assigned',
      index: true,
    },
    assignedBy: { type: String, default: '' },
  },
  { timestamps: true }
);

assignmentSchema.index({ exam: 1, studentId: 1 }, { unique: true });

const Assignment = mongoose.model('Assignment', assignmentSchema);
export default Assignment;
