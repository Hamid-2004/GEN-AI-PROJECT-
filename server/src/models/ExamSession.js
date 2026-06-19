import mongoose from 'mongoose';

/**
 * Aggregated record of a single student's exam attempt. Used to generate
 * the final report after the exam is completed.
 */
const examSessionSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', index: true },
    studentId: { type: String, index: true },
    studentName: { type: String },
    studentEmail: { type: String },
    ipAddress: { type: String },

    status: {
      type: String,
      enum: ['in-progress', 'completed', 'terminated'],
      default: 'in-progress',
    },

    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date },
    loginTime: { type: Date },
    logoutTime: { type: Date },
    durationSeconds: { type: Number, default: 0 },

    // Phase 6 aggregated counters
    warnings: { type: Number, default: 0 },
    violations: { type: Number, default: 0 },
    screenshots: { type: Number, default: 0 },
    recordingPath: { type: String, default: '' },

    riskScore: { type: Number, default: 0 },
    riskLevel: {
      type: String,
      enum: ['SAFE', 'LOW', 'MEDIUM', 'HIGH'],
      default: 'SAFE',
      index: true,
    },

    // Activity counters aggregated for quick reporting
    websitesVisited: [{ type: String }],
    tabSwitches: { type: Number, default: 0 },
    focusLossEvents: { type: Number, default: 0 },
    windowMinimizeEvents: { type: Number, default: 0 },
    warningEvents: { type: Number, default: 0 },
    aiViolations: { type: Number, default: 0 },
    screenshotCount: { type: Number, default: 0 },

    recording: { type: mongoose.Schema.Types.ObjectId, ref: 'Recording' },
  },
  { timestamps: true }
);

// Phase 11: hot-path compound indexes
examSessionSchema.index({ studentId: 1, status: 1 });
examSessionSchema.index({ status: 1, startedAt: -1 });

const ExamSession = mongoose.model('ExamSession', examSessionSchema);
export default ExamSession;
