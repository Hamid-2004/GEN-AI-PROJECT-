import mongoose from 'mongoose';

/**
 * A violation / suspicious-behaviour event raised against a student.
 * Examples: Tab Switching, Focus Loss, Window Minimize, Browser Change,
 * Suspicious Activity, AI tool usage.
 */
const warningSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', index: true },
    studentId: { type: String, index: true },
    studentName: { type: String },

    type: {
      type: String,
      required: true,
      enum: [
        'TAB_SWITCH',
        'FULLSCREEN_EXIT',
        'MULTIPLE_MONITOR',
        'FACE_NOT_DETECTED',
        'SCREEN_BLOCKED',
        'FOCUS_LOSS',
        'WINDOW_MINIMIZE',
        'WINDOW_BLUR',
        'BROWSER_CHANGE',
        'APP_SWITCH',
        'UNAUTHORIZED_WEBSITE',
        'MULTI_MONITOR',
        'IDLE',
        'SUSPICIOUS_ACTIVITY',
        'REPEATED_VIOLATIONS',
        'AI_TOOL_DETECTED',
        'MULTIPLE_FACES',
        'NO_FACE',
        'OTHER',
      ],
      default: 'OTHER',
    },
    severity: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      default: 'MEDIUM',
      index: true,
    },
    website: { type: String },
    message: { type: String, default: '' },
    acknowledged: { type: Boolean, default: false },
  },
  { timestamps: true }
);

warningSchema.index({ createdAt: -1 });
warningSchema.index({ severity: 1, createdAt: -1 });
warningSchema.index({ studentId: 1, createdAt: -1 });

const Warning = mongoose.model('Warning', warningSchema);
export default Warning;
