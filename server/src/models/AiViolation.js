import mongoose from 'mongoose';

/**
 * Academic-integrity event specifically tracking the usage of AI tools
 * (ChatGPT, Gemini, Claude, Copilot, Perplexity, DeepSeek, ...).
 */
const aiViolationSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', index: true },
    studentId: { type: String, index: true },
    studentName: { type: String },

    type: { type: String, default: 'AI_TOOL_DETECTED' },
    tool: { type: String, default: 'Unknown AI Tool' },
    website: { type: String, required: true },
    severity: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      default: 'HIGH',
    },
    detail: { type: String, default: '' },
  },
  { timestamps: true }
);

const AiViolation = mongoose.model('AiViolation', aiViolationSchema);
export default AiViolation;
