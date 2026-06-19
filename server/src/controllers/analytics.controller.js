import {
  getAnalytics,
  getInsights,
  getStudentRankings,
} from '../services/analytics.service.js';
import { generateAnalyticsPdf } from '../services/pdf.service.js';
import { auditLog } from '../services/audit.service.js';

const VALID_PERIODS = new Set(['daily', 'weekly', 'monthly']);
const VALID_SORT = new Set(['risk', 'violations', 'warnings']);

export async function analytics(req, res) {
  const days = Math.min(Math.max(Number(req.query.days) || 14, 7), 90);
  const period = VALID_PERIODS.has(req.query.period) ? req.query.period : 'daily';
  const data = await getAnalytics({ days, period });
  res.json(data);
}

export async function insights(req, res) {
  const data = await getInsights();
  res.json(data);
}

export async function rankings(req, res) {
  const sortBy = VALID_SORT.has(req.query.sortBy) ? req.query.sortBy : 'risk';
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
  const data = await getStudentRankings({ sortBy, limit });
  res.json(data);
}

export async function activityTrends(req, res) {
  const period = VALID_PERIODS.has(req.query.period) ? req.query.period : 'daily';
  const data = await getActivityTrends({ period });
  res.json(data);
}

export async function violationAnalytics(req, res) {
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
  const data = await getViolationAnalytics({ limit });
  res.json(data);
}

export async function exportAnalyticsPdf(req, res) {
  const period = VALID_PERIODS.has(req.query.period) ? req.query.period : 'daily';
  const [analyticsData, insightsData] = await Promise.all([
    getAnalytics({ days: 30, period }),
    getInsights(),
  ]);

  const { absolutePath, fileName } = await generateAnalyticsPdf({
    analytics: analyticsData,
    insights: insightsData,
    generatedAt: new Date(),
  });

  await auditLog(req.admin, 'EXPORT_DATA', {
    target: 'analytics.pdf',
    detail: `period=${period}`,
  });

  res.download(absolutePath, fileName);
}
