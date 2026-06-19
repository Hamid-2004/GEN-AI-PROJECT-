import mongoose from 'mongoose';

/**
 * Human-readable chronological timeline of a student's exam attempt.
 * Example entries: "Login", "Approved", "Tab Switch", "ChatGPT Detected",
 * "Screenshot Captured".
 */
const timelineSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', index: true },
    studentId: { type: String, index: true },
    studentName: { type: String },
    session: { type: mongoose.Schema.Types.ObjectId, ref: 'ExamSession' },

    event: { type: String, required: true },
    category: {
      type: String,
      enum: ['SYSTEM', 'ACTIVITY', 'WARNING', 'VIOLATION', 'AI', 'RECORDING', 'SCREENSHOT'],
      default: 'ACTIVITY',
    },
    severity: { type: String, enum: ['INFO', 'LOW', 'MEDIUM', 'HIGH'], default: 'INFO' },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

const Timeline = mongoose.model('Timeline', timelineSchema);
export default Timeline;
