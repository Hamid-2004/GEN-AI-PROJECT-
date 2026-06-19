import mongoose from 'mongoose';

/**
 * Immutable audit trail entry for every recorded violation.
 */
const violationAuditSchema = new mongoose.Schema(
  {
    action: { type: String, required: true, index: true },
    student: { type: String, required: true, index: true },
    studentName: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now, index: true },
    details: { type: String, default: '' },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

const ViolationAudit = mongoose.model('ViolationAudit', violationAuditSchema);
export default ViolationAudit;
