import mongoose from 'mongoose';

/**
 * Evidence screenshot captured on the student machine and uploaded to the
 * server. Captured every 30s and on key events (tab switch, focus loss,
 * minimize, AI tool detection).
 */
const screenshotSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', index: true },
    studentId: { type: String, index: true },
    studentName: { type: String },

    session: { type: mongoose.Schema.Types.ObjectId, ref: 'ExamSession' },

    screenshotPath: { type: String, default: '' }, // public URL e.g. /uploads/...
    fileName: { type: String, default: '' },
    eventType: {
      type: String,
      default: 'INTERVAL', // INTERVAL | TAB_SWITCH | FOCUS_LOST | WINDOW_MINIMIZED | AI_TOOL_DETECTED
    },
    sizeBytes: { type: Number, default: 0 },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

const Screenshot = mongoose.model('Screenshot', screenshotSchema);
export default Screenshot;
