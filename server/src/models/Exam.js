import mongoose from 'mongoose';

/**
 * An examination definition created and managed by an administrator.
 * Students are assigned to exams via the Assignment collection.
 */
const examSchema = new mongoose.Schema(
  {
    examName: { type: String, required: true, trim: true },
    courseName: { type: String, default: '', trim: true },
    description: { type: String, default: '' },
    durationMinutes: { type: Number, default: 60 },
    startTime: { type: Date },
    endTime: { type: Date },
    status: {
      type: String,
      enum: ['scheduled', 'active', 'completed', 'archived'],
      default: 'scheduled',
      index: true,
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
    createdByName: { type: String, default: '' },
  },
  { timestamps: true }
);

const Exam = mongoose.model('Exam', examSchema);
export default Exam;
