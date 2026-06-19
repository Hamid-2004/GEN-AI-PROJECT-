import mongoose from 'mongoose';

export const AI_DETECTION_TYPES = [
  'LOOKING_LEFT',
  'LOOKING_RIGHT',
  'LOOKING_DOWN',
  'LOOKING_AWAY',
  'SCREEN_FOCUS',
  'AWAY_FROM_SCREEN',
  'MOBILE_PHONE_DETECTED',
  'ADDITIONAL_PERSON',
  'UNAUTHORIZED_PRESENCE',
];

export const AI_DETECTION_CATEGORIES = ['HEAD_POSE', 'GAZE', 'PHONE', 'PERSON'];

const aiDetectionSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', index: true },
    studentId: { type: String, required: true, index: true },
    studentName: { type: String, default: '' },

    category: {
      type: String,
      enum: AI_DETECTION_CATEGORIES,
      required: true,
      index: true,
    },
    detectionType: {
      type: String,
      enum: AI_DETECTION_TYPES,
      required: true,
      index: true,
    },

    confidence: { type: Number, default: 0, min: 0, max: 100 },
    riskScore: { type: Number, default: 0 },
    riskLevel: {
      type: String,
      enum: ['SAFE', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      default: 'LOW',
      index: true,
    },

    evidence: { type: String, default: '' },
    message: { type: String, default: '' },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

const AiDetection = mongoose.model('AiDetection', aiDetectionSchema);
export default AiDetection;
