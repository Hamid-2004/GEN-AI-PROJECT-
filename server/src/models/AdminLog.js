import mongoose from 'mongoose';

/**
 * Audit trail of administrator actions for accountability.
 */
const adminLogSchema = new mongoose.Schema(
  {
    admin: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', index: true },
    adminName: { type: String, default: '' },
    adminEmail: { type: String, default: '' },

    action: {
      type: String,
      required: true,
      enum: [
        'LOGIN',
        'LOGOUT',
        'APPROVE_STUDENT',
        'REJECT_STUDENT',
        'REPORT_GENERATED',
        'REPORT_DOWNLOAD',
        'EXPORT_DATA',
        'EXAM_CREATE',
        'EXAM_UPDATE',
        'EXAM_DELETE',
        'ASSIGN_STUDENT',
        'UNASSIGN_STUDENT',
        'ACK_WARNING',
        'FACE_VERIFICATION',
        'VIOLATION_RECORDED',
      ],
      index: true,
    },
    target: { type: String, default: '' },
    detail: { type: String, default: '' },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
    ip: { type: String, default: '' },
  },
  { timestamps: true }
);

const AdminLog = mongoose.model('AdminLog', adminLogSchema);
export default AdminLog;
