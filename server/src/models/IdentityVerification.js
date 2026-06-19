import mongoose from 'mongoose';

/**
 * Identity verification record — reference image vs live webcam comparison.
 */
const identityVerificationSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', index: true },
    studentId: { type: String, required: true, index: true },
    studentName: { type: String, default: '' },

    referenceImage: { type: String, default: '' },
    liveImage: { type: String, default: '' },

    status: {
      type: String,
      enum: ['VERIFIED', 'UNVERIFIED', 'PENDING'],
      default: 'PENDING',
      index: true,
    },
    similarityScore: { type: Number, default: 0, min: 0, max: 100 },
    faceCount: { type: Number, default: 0 },
    message: { type: String, default: '' },
    verifiedAt: { type: Date },
  },
  { timestamps: true }
);

const IdentityVerification = mongoose.model('IdentityVerification', identityVerificationSchema);
export default IdentityVerification;
