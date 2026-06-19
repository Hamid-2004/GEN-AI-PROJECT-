import mongoose from 'mongoose';

/**
 * Metadata about a screen recording captured during an exam session.
 * The actual media file is stored on disk (student machine and/or server
 * uploads dir); this collection holds the reference + lifecycle status.
 */
const recordingSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', index: true },
    studentId: { type: String, index: true },
    studentName: { type: String },

    session: { type: mongoose.Schema.Types.ObjectId, ref: 'ExamSession' },

    status: {
      type: String,
      enum: ['recording', 'completed', 'failed'],
      default: 'recording',
    },
    recordingName: { type: String, default: '' },
    path: { type: String, default: '' },
    filePath: { type: String, default: '' },
    fileName: { type: String, default: '' },
    durationSeconds: { type: Number, default: 0 },
    sizeBytes: { type: Number, default: 0 },
    chunkCount: { type: Number, default: 0 },
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date },
  },
  { timestamps: true }
);

recordingSchema.index({ studentId: 1, status: 1 });

const Recording = mongoose.model('Recording', recordingSchema);
export default Recording;
