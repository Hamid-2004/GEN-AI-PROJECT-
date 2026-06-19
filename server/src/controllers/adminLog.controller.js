import { AdminLog } from '../models/index.js';

export async function listAdminLogs(req, res) {
  const { action, limit = 300 } = req.query;
  const filter = {};
  if (action) filter.action = action;
  const logs = await AdminLog.find(filter)
    .sort({ createdAt: -1 })
    .limit(Math.min(Number(limit) || 300, 1000))
    .lean();
  res.json(logs);
}
