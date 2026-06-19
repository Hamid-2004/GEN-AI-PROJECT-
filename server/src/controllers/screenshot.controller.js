import { Screenshot } from '../models/index.js';

export async function listScreenshots(req, res) {
  const { studentId, eventType, limit = 100 } = req.query;
  const filter = {};
  if (studentId) filter.studentId = studentId;
  if (eventType) filter.eventType = eventType;
  const screenshots = await Screenshot.find(filter)
    .sort({ timestamp: -1 })
    .limit(Math.min(Number(limit) || 100, 500))
    .lean();
  res.json(screenshots);
}

/**
 * Returns the most recent screenshot per student (used for the live preview
 * grid as a REST fallback / initial snapshot).
 */
export async function latestScreenshots(req, res) {
  const latest = await Screenshot.aggregate([
    { $sort: { timestamp: -1 } },
    {
      $group: {
        _id: '$studentId',
        screenshot: { $first: '$$ROOT' },
      },
    },
    { $replaceRoot: { newRoot: '$screenshot' } },
  ]);
  res.json(latest);
}
