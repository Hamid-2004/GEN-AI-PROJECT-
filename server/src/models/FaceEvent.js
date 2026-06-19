import mongoose from 'mongoose';

/**
 * Persisted face monitoring event with optional screenshot evidence.
 */
const FACE_EVENT_TYPES = [
  'FACE_DETECTED',
  'FACE_MISSING',
  'MULTIPLE_FACES',
  'IDENTITY_VERIFIED',
];

const faceEventSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', index: true },
    studentId: { type: String, required: true, index: true },
    studentName: { type: String, default: '' },

    eventType: {
      type: String,
      required: true,
      enum: FACE_EVENT_TYPES,
      index: true,
    },
    faceCount: { type: Number, default: 0 },
    facePresent: { type: Boolean, default: false },
    confidenceScore: { type: Number, default: 0, min: 0, max: 100 },

    screenshot: { type: String, default: '' },
    message: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

export { FACE_EVENT_TYPES };
const FaceEvent = mongoose.model('FaceEvent', faceEventSchema);
export default FaceEvent;
