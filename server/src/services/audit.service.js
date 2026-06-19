import { AdminLog } from '../models/index.js';

/**
 * Records an administrator action to the audit trail. Never throws – auditing
 * must not break the primary request.
 */
export async function auditLog(admin, action, { target = '', detail = '', meta = {}, ip = '' } = {}) {
  try {
    await AdminLog.create({
      admin: admin?._id,
      adminName: admin?.name || (admin ? 'Administrator' : 'System'),
      adminEmail: admin?.email || '',
      action,
      target,
      detail,
      meta,
      ip,
    });
  } catch (err) {
    console.error('[audit] failed to write admin log:', err.message);
  }
}

export default auditLog;
