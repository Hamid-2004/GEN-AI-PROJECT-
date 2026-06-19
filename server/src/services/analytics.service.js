import {
  Student,
  Exam,
  ExamSession,
  Warning,
  Violation,
  AiViolation,
  AiDetection,
  ActivityLog,
} from '../models/index.js';

const DAY_MS = 24 * 60 * 60 * 1000;

const PERIOD_CONFIG = {
  daily: { buckets: 30, sinceDays: 30, format: '%Y-%m-%d' },
  weekly: { buckets: 12, sinceDays: 84, format: '%Y-W%U' },
  monthly: { buckets: 12, sinceDays: 365, format: '%Y-%m' },
};

function dayKey(d) {
  return new Date(d).toISOString().slice(0, 10);
}

function monthKey(d) {
  const date = new Date(d);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function weekKey(d) {
  const date = new Date(d);
  const start = new Date(date);
  start.setDate(date.getDate() - date.getDay());
  return dayKey(start);
}

function periodGroup(dateField, format) {
  return [
    {
      $group: {
        _id: { $dateToString: { format, date: dateField } },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ];
}

function fillSeries(rows, period, buckets) {
  const map = new Map(rows.map((r) => [r._id, r.count]));
  const series = [];
  const today = new Date();

  if (period === 'monthly') {
    for (let i = buckets - 1; i >= 0; i -= 1) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const key = monthKey(d);
      series.push({ date: key, count: map.get(key) || 0 });
    }
    return series;
  }

  if (period === 'weekly') {
    for (let i = buckets - 1; i >= 0; i -= 1) {
      const d = new Date(today.getTime() - i * 7 * DAY_MS);
      const key = weekKey(d);
      series.push({ date: key, count: map.get(key) || 0 });
    }
    return series;
  }

  for (let i = buckets - 1; i >= 0; i -= 1) {
    const d = new Date(today.getTime() - i * DAY_MS);
    const key = dayKey(d);
    series.push({ date: key, count: map.get(key) || 0 });
  }
  return series;
}

function mergeSeries(seriesList) {
  const map = new Map();
  for (const rows of seriesList) {
    for (const { date, count } of rows) {
      map.set(date, (map.get(date) || 0) + count);
    }
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));
}

/** Composite integrity score for student ranking. */
export function compositeRiskScore(student = {}) {
  const violations = Number(student.violationCount) || 0;
  const warnings = Number(student.warningCount) || 0;
  const aiViolations = Number(student.aiViolationCount) || 0;
  const aiRisk = Number(student.aiRiskScore) || 0;
  return Math.round(violations * 10 + warnings * 3 + aiViolations * 15 + aiRisk * 0.5);
}

export function riskLevelFromScore(score = 0) {
  if (score === 0) return 'SAFE';
  if (score <= 15) return 'LOW';
  if (score <= 40) return 'MEDIUM';
  if (score <= 75) return 'HIGH';
  return 'CRITICAL';
}

async function aggregateTrend(Model, match, dateField, period, buckets) {
  const cfg = PERIOD_CONFIG[period] || PERIOD_CONFIG.daily;
  const rows = await Model.aggregate([{ $match: match }, ...periodGroup(dateField, cfg.format)]);
  return fillSeries(rows, period, buckets);
}

export async function getDashboardMetrics() {
  const [
    totalStudents,
    activeStudents,
    totalWarnings,
    totalViolations,
    criticalAlerts,
  ] = await Promise.all([
    Student.countDocuments({}),
    Student.countDocuments({
      status: 'approved',
      $or: [{ monitoringStatus: 'active' }, { proctorState: 'MONITORING' }],
    }),
    Warning.countDocuments({}),
    Violation.countDocuments({}),
    Promise.all([
      Violation.countDocuments({ severity: { $in: ['HIGH', 'CRITICAL'] } }),
      Warning.countDocuments({ severity: { $in: ['HIGH', 'CRITICAL'] } }),
    ]).then(([v, w]) => v + w),
  ]);

  return { totalStudents, activeStudents, totalWarnings, totalViolations, criticalAlerts };
}

export async function getActivityTrends({ period = 'daily' } = {}) {
  const cfg = PERIOD_CONFIG[period] || PERIOD_CONFIG.daily;
  const since = new Date(Date.now() - cfg.sinceDays * DAY_MS);
  const matchCreated = { createdAt: { $gte: since } };
  const matchTimestamp = { timestamp: { $gte: since } };

  const [warnings, violations, activity, aiViolations] = await Promise.all([
    aggregateTrend(Warning, matchCreated, '$createdAt', period, cfg.buckets),
    aggregateTrend(Violation, matchTimestamp, '$timestamp', period, cfg.buckets),
    aggregateTrend(ActivityLog, matchCreated, '$createdAt', period, cfg.buckets),
    aggregateTrend(AiViolation, matchCreated, '$createdAt', period, cfg.buckets),
  ]);

  return {
    period,
    combined: mergeSeries([warnings, violations, activity]),
    warnings,
    violations,
    activity,
    aiViolations,
  };
}

export async function getViolationAnalytics({ limit = 10 } = {}) {
  const [topViolations, bySeverity, byTypeRecent] = await Promise.all([
    Violation.aggregate([
      { $group: { _id: '$type', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: limit },
      { $project: { type: '$_id', count: 1, _id: 0 } },
    ]),
    Violation.aggregate([
      { $group: { _id: '$severity', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Violation.aggregate([
      { $match: { timestamp: { $gte: new Date(Date.now() - 30 * DAY_MS) } } },
      { $group: { _id: '$type', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: limit },
    ]),
  ]);

  const mostRiskyStudents = await Student.aggregate([
    {
      $match: {
        $or: [
          { violationCount: { $gt: 0 } },
          { warningCount: { $gt: 0 } },
          { aiViolationCount: { $gt: 0 } },
          { aiRiskScore: { $gt: 0 } },
        ],
      },
    },
    {
      $addFields: {
        compositeScore: {
          $add: [
            { $multiply: [{ $ifNull: ['$violationCount', 0] }, 10] },
            { $multiply: [{ $ifNull: ['$warningCount', 0] }, 3] },
            { $multiply: [{ $ifNull: ['$aiViolationCount', 0] }, 15] },
            { $multiply: [{ $ifNull: ['$aiRiskScore', 0] }, 0.5] },
          ],
        },
      },
    },
    { $sort: { compositeScore: -1 } },
    { $limit: limit },
    {
      $project: {
        studentId: 1,
        name: 1,
        violationCount: 1,
        warningCount: 1,
        aiViolationCount: 1,
        aiRiskScore: 1,
        aiRiskLevel: 1,
        compositeScore: 1,
      },
    },
  ]);

  return {
    topViolations,
    violationSeverity: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((sev) => ({
      severity: sev,
      count: bySeverity.find((b) => b._id === sev)?.count || 0,
    })),
    recentByType: byTypeRecent.map((r) => ({ type: r._id, count: r.count })),
    mostRiskyStudents: mostRiskyStudents.map((s) => ({
      ...s,
      riskLevel: riskLevelFromScore(s.compositeScore),
    })),
  };
}

export async function getStudentRankings({ sortBy = 'risk', limit = 50 } = {}) {
  const capped = Math.min(Math.max(Number(limit) || 50, 1), 200);
  const sortField =
    sortBy === 'violations'
      ? { violationCount: -1, warningCount: -1 }
      : sortBy === 'warnings'
        ? { warningCount: -1, violationCount: -1 }
        : null;

  let pipeline = [
    {
      $match: {
        status: { $in: ['approved', 'pending'] },
      },
    },
    {
      $addFields: {
        compositeScore: {
          $add: [
            { $multiply: [{ $ifNull: ['$violationCount', 0] }, 10] },
            { $multiply: [{ $ifNull: ['$warningCount', 0] }, 3] },
            { $multiply: [{ $ifNull: ['$aiViolationCount', 0] }, 15] },
            { $multiply: [{ $ifNull: ['$aiRiskScore', 0] }, 0.5] },
          ],
        },
      },
    },
  ];

  if (sortField) {
    pipeline.push({ $sort: sortField });
  } else {
    pipeline.push({ $sort: { compositeScore: -1, violationCount: -1 } });
  }

  pipeline.push(
    { $limit: capped },
    {
      $project: {
        studentId: 1,
        name: 1,
        email: 1,
        status: 1,
        violationCount: 1,
        warningCount: 1,
        aiViolationCount: 1,
        aiRiskScore: 1,
        aiRiskLevel: 1,
        compositeScore: 1,
        proctorState: 1,
      },
    }
  );

  const rows = await Student.aggregate(pipeline);
  return {
    sortBy,
    rankings: rows.map((s, idx) => ({
      rank: idx + 1,
      ...s,
      riskLevel: riskLevelFromScore(s.compositeScore),
    })),
  };
}

export async function getInsights() {
  const since30 = new Date(Date.now() - 30 * DAY_MS);
  const since7 = new Date(Date.now() - 7 * DAY_MS);
  const since14 = new Date(Date.now() - 14 * DAY_MS);

  const [
    dashboard,
    violationAnalytics,
    aiByCategory,
    riskDistribution,
    thisWeekEvents,
    lastWeekEvents,
    peakHours,
    sessionStats,
  ] = await Promise.all([
    getDashboardMetrics(),
    getViolationAnalytics({ limit: 5 }),
    AiDetection.aggregate([
      { $match: { timestamp: { $gte: since30 } } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Student.aggregate([
      {
        $addFields: {
          compositeScore: {
            $add: [
              { $multiply: [{ $ifNull: ['$violationCount', 0] }, 10] },
              { $multiply: [{ $ifNull: ['$warningCount', 0] }, 3] },
              { $multiply: [{ $ifNull: ['$aiViolationCount', 0] }, 15] },
              { $multiply: [{ $ifNull: ['$aiRiskScore', 0] }, 0.5] },
            ],
          },
        },
      },
      {
        $bucket: {
          groupBy: '$compositeScore',
          boundaries: [0, 1, 16, 41, 76, 1000],
          default: 'Other',
          output: { count: { $sum: 1 } },
        },
      },
    ]),
    Promise.all([
      Warning.countDocuments({ createdAt: { $gte: since7 } }),
      Violation.countDocuments({ timestamp: { $gte: since7 } }),
    ]).then(([w, v]) => w + v),
    Promise.all([
      Warning.countDocuments({ createdAt: { $gte: since14, $lt: since7 } }),
      Violation.countDocuments({ timestamp: { $gte: since14, $lt: since7 } }),
    ]).then(([w, v]) => w + v),
    Warning.aggregate([
      { $match: { createdAt: { $gte: since30 } } },
      { $group: { _id: { $hour: '$createdAt' }, count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
    ]),
    ExamSession.aggregate([
      { $match: { startedAt: { $gte: since30 } } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          avgDuration: { $avg: '$durationSeconds' },
        },
      },
    ]),
  ]);

  const riskLabels = {
    0: 'SAFE',
    1: 'LOW',
    16: 'MEDIUM',
    41: 'HIGH',
    76: 'CRITICAL',
  };

  const weekChange =
    lastWeekEvents === 0
      ? thisWeekEvents > 0
        ? 100
        : 0
      : Math.round(((thisWeekEvents - lastWeekEvents) / lastWeekEvents) * 100);

  return {
    dashboard,
    topViolations: violationAnalytics.topViolations,
    mostRiskyStudents: violationAnalytics.mostRiskyStudents.slice(0, 5),
    aiDetectionsByCategory: aiByCategory.map((r) => ({ category: r._id, count: r.count })),
    riskDistribution: riskDistribution.map((r) => ({
      level: riskLabels[r._id] || 'Other',
      count: r.count,
    })),
    weekOverWeek: {
      thisWeek: thisWeekEvents,
      lastWeek: lastWeekEvents,
      changePercent: weekChange,
    },
    peakHours: peakHours.map((r) => ({ hour: r._id, count: r.count })),
    sessions: {
      total: sessionStats[0]?.total || 0,
      completed: sessionStats[0]?.completed || 0,
      avgDurationSeconds: Math.round(sessionStats[0]?.avgDuration || 0),
    },
  };
}

export async function getAnalytics({ days = 14, period = 'daily' } = {}) {
  const since = new Date(Date.now() - days * DAY_MS);

  const [
    dashboard,
    trends,
    durationAgg,
    warningSeverity,
    violationAnalytics,
    rankings,
    totalExams,
    totalSessions,
  ] = await Promise.all([
    getDashboardMetrics(),
    getActivityTrends({ period }),
    ExamSession.aggregate([
      { $match: { durationSeconds: { $gt: 0 } } },
      { $group: { _id: null, avg: { $avg: '$durationSeconds' }, total: { $sum: '$durationSeconds' } } },
    ]),
    Warning.aggregate([{ $group: { _id: '$severity', count: { $sum: 1 } } }]),
    getViolationAnalytics({ limit: 10 }),
    getStudentRankings({ sortBy: 'risk', limit: 10 }),
    Exam.countDocuments({}),
    ExamSession.countDocuments({}),
  ]);

  const dailyGroup = periodGroup('$createdAt', '%Y-%m-%d');
  const [warningRows, aiRows, activityRows] = await Promise.all([
    Warning.aggregate([{ $match: { createdAt: { $gte: since } } }, ...dailyGroup]),
    AiViolation.aggregate([{ $match: { createdAt: { $gte: since } } }, ...dailyGroup]),
    ActivityLog.aggregate([{ $match: { createdAt: { $gte: since } } }, ...dailyGroup]),
  ]);

  return {
    dashboard,
    totals: {
      totalStudents: dashboard.totalStudents,
      activeStudents: dashboard.activeStudents,
      totalWarnings: dashboard.totalWarnings,
      totalViolations: dashboard.totalViolations,
      criticalAlerts: dashboard.criticalAlerts,
      totalExams,
      totalSessions,
      totalAiViolations: await AiViolation.countDocuments({}),
      avgExamDurationSeconds: Math.round(durationAgg[0]?.avg || 0),
      totalExamDurationSeconds: durationAgg[0]?.total || 0,
    },
    trends: {
      ...trends,
      warningsDaily: fillSeries(warningRows, 'daily', days),
      aiViolationsDaily: fillSeries(aiRows, 'daily', days),
      activityDaily: fillSeries(activityRows, 'daily', days),
      warnings: trends.warnings,
      aiViolations: trends.aiViolations,
      activity: trends.activity,
      combined: trends.combined,
    },
    severityDistribution: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((sev) => ({
      severity: sev,
      count: warningSeverity.find((b) => b._id === sev)?.count || 0,
    })),
    violationAnalytics,
    topRiskyStudents: violationAnalytics.mostRiskyStudents,
    rankings: rankings.rankings,
    period,
  };
}

export default getAnalytics;
