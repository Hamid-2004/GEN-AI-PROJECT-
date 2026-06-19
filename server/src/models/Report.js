import mongoose from 'mongoose';

/**
 * Metadata for a generated PDF examination report. The PDF file itself lives
 * on disk under the uploads directory; this document references it and stores
 * the summarized figures for quick listing.
 */
const reportSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', index: true },
    studentId: { type: String, index: true },
    studentName: { type: String },
    studentEmail: { type: String },
    session: { type: mongoose.Schema.Types.ObjectId, ref: 'ExamSession' },

    filePath: { type: String, default: '' }, // public URL
    fileName: { type: String, default: '' },

    examName: { type: String, default: '' },

    examDurationSeconds: { type: Number, default: 0 },
    warningCount: { type: Number, default: 0 },
    aiViolationCount: { type: Number, default: 0 },
    violationCount: { type: Number, default: 0 },
    tabSwitches: { type: Number, default: 0 },
    browserSwitches: { type: Number, default: 0 },
    focusLossEvents: { type: Number, default: 0 },
    screenshotCount: { type: Number, default: 0 },
    recordingCount: { type: Number, default: 0 },

    riskScore: { type: Number, default: 0 },
    riskLevel: { type: String, enum: ['SAFE', 'LOW', 'MEDIUM', 'HIGH'], default: 'SAFE', index: true },

    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const Report = mongoose.model('Report', reportSchema);
export default Report;
