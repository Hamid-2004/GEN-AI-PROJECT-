import { Timeline } from '../models/index.js';

export async function getTimeline(req, res) {
  const { studentId } = req.params;
  const entries = await Timeline.find({ studentId })
    .sort({ timestamp: 1 })
    .lean();
  res.json(entries);
}
