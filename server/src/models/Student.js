import mongoose from 'mongoose';

/**
 * Represents a student that has connected to the proctoring system.
 * A student record is created the moment a `student-request` is received
 * and is updated through the lifecycle of the exam.
 */
const studentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    studentId: { type: String, required: true, trim: true, index: true },
    deviceName: { type: String, default: 'Unknown Device' },
    os: { type: String, default: 'Unknown OS' },
    serverIp: { type: String, default: '' },
    ipAddress: { type: String, default: 'N/A' },

    socketId: { type: String, default: null },

    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'disconnected'],
      default: 'pending',
      index: true,
    },
    examStatus: {
      type: String,
      enum: ['not-started', 'in-progress', 'completed'],
      default: 'not-started',
    },
    monitoringStatus: {
      type: String,
      enum: ['inactive', 'active', 'paused'],
      default: 'inactive',
    },
    recordingStatus: {
      type: String,
      enum: ['idle', 'recording', 'stopped'],
      default: 'idle',
    },

    online: { type: Boolean, default: true },

    /** Live proctoring state shown on the admin dashboard */
    proctorState: {
      type: String,
      enum: ['ONLINE', 'MONITORING', 'WARNING', 'CRITICAL', 'DISCONNECTED'],
      default: 'ONLINE',
      index: true,
    },

    warningCount: { type: Number, default: 0 },
    violationCount: { type: Number, default: 0 },
    aiViolationCount: { type: Number, default: 0 },
    screenshotCount: { type: Number, default: 0 },

    // Phase 4: latest evidence screenshot for the live preview grid
    lastScreenshot: { type: String, default: '' },
    lastScreenshotAt: { type: Date },

    connectionTime: { type: Date, default: Date.now },
    loginTime: { type: Date, default: Date.now },
    approvedAt: { type: Date },
    examStartedAt: { type: Date },
    rejectedAt: { type: Date },
    rejectionReason: { type: String },
    lastActivity: { type: Date, default: Date.now },
    lastActivityType: { type: String, default: '' },
    lastSeen: { type: Date, default: Date.now },

    /** Phase 7: identity verification */
    verificationStatus: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'UNVERIFIED'],
      default: 'PENDING',
      index: true,
    },
    referenceImage: { type: String, default: '' },
    lastVerificationScore: { type: Number, default: 0 },
    lastVerifiedAt: { type: Date },

    /** Phase 7: live face monitoring */
    facePresent: { type: Boolean, default: false },
    faceStatus: {
      type: String,
      enum: ['UNKNOWN', 'PRESENT', 'MISSING', 'MULTIPLE'],
      default: 'UNKNOWN',
      index: true,
    },
    lastFaceCount: { type: Number, default: 0 },
    lastFaceCheckAt: { type: Date },

    /** Phase 9: AI vision monitoring */
    aiRiskScore: { type: Number, default: 0 },
    aiRiskLevel: {
      type: String,
      enum: ['SAFE', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      default: 'SAFE',
      index: true,
    },
    lastAiDetectionAt: { type: Date },
    lastAiDetectionType: { type: String, default: '' },
    lastAiConfidence: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const Student = mongoose.model('Student', studentSchema);
export default Student;
