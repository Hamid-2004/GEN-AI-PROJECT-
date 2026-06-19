import mongoose from 'mongoose';

/**
 * AI proctoring integrity violation with optional screenshot evidence.
 */
const VIOLATION_TYPES = [
  'TAB_SWITCH',
  'FULLSCREEN_EXIT',
  'MULTIPLE_MONITOR',
  'FACE_NOT_DETECTED',
  'MULTIPLE_FACES',
  'SCREEN_BLOCKED',
  'SUSPICIOUS_ACTIVITY',
];

const violationSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', index: true },
    studentId: { type: String, required: true, index: true },
    studentName: { type: String, default: '' },

    type: {
      type: String,
      required: true,
      enum: VIOLATION_TYPES,
      index: true,
    },
    severity: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      default: 'MEDIUM',
      index: true,
    },
    message: { type: String, default: '' },
    screenshot: { type: String, default: '' },
    session: { type: mongoose.Schema.Types.ObjectId, ref: 'ExamSession', index: true },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

violationSchema.index({ severity: 1, timestamp: -1 });
violationSchema.index({ studentId: 1, timestamp: -1 });
violationSchema.index({ type: 1, timestamp: -1 });

export { VIOLATION_TYPES };
const Violation = mongoose.model('Violation', violationSchema);
export default Violation;
