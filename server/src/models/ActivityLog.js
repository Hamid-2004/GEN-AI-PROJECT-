import mongoose from 'mongoose';

/**
 * Append-only stream of everything that happens in the system.
 * Examples: Student Connected, Student Approved, Browser Switch,
 * Window Minimized, Focus Lost, Recording Started, Recording Stopped.
 */
const activityLogSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', index: true },
    studentId: { type: String, index: true },
    studentName: { type: String },

    type: {
      type: String,
      required: true,
      enum: [
        'STUDENT_CONNECTED',
        'STUDENT_DISCONNECTED',
        'STUDENT_APPROVED',
        'STUDENT_REJECTED',
        'EXAM_STARTED',
        'EXAM_ENDED',
        'BROWSER_SWITCH',
        'WINDOW_MINIMIZED',
        'WINDOW_BLUR',
        'FOCUS_LOST',
        'FOCUS_GAINED',
        'TAB_SWITCH',
        'APP_SWITCH',
        'UNAUTHORIZED_WEBSITE',
        'MULTI_MONITOR',
        'IDLE',
        'SCREENSHOT_CAPTURED',
        'RECORDING_STARTED',
        'RECORDING_STOPPED',
        'WARNING_RAISED',
        'AI_TOOL_DETECTED',
        'INFO',
      ],
      default: 'INFO',
    },
    message: { type: String, default: '' },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ type: 1, createdAt: -1 });

const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);
export default ActivityLog;
