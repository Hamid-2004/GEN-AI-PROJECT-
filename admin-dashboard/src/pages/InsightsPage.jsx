import { useEffect, useState } from 'react';
import {
  Lightbulb,
  TrendingUp,
  TrendingDown,
  Minus,
  ShieldAlert,
  Brain,
  Clock,
  Users,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { PageHeader, Card, Spinner, EmptyState } from '../components/ui/Misc.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import { AiRiskBadge } from '../components/ui/Badge.jsx';
import { dataApi } from '../services/api.js';
import { fmtDuration, prettyLabel } from '../lib/format.js';

const RISK_COLORS = {
  SAFE: '#10b981',
  LOW: '#eab308',
  MEDIUM: '#f97316',
  HIGH: '#ef4444',
  CRITICAL: '#be123c',
  Other: '#64748b',
};

const AI_COLORS = ['#6366f1', '#8b5cf6', '#a78bfa', '#c4b5fd'];
const tooltipStyle = {
  background: '#0e1428',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: 12,
  color: '#fff',
};

export default function InsightsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    dataApi
      .insights()
      .then((d) => active && setData(d))
      .catch(() => active && setData(null))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const wow = data?.weekOverWeek;
  const WowIcon = wow?.changePercent > 0 ? TrendingUp : wow?.changePercent < 0 ? TrendingDown : Minus;
  const wowColor =
    wow?.changePercent > 0 ? 'text-rose-300' : wow?.changePercent < 0 ? 'text-emerald-300' : 'text-slate-400';

  return (
    <div>
      <PageHeader
        title="Insights"
        subtitle="Cross-cutting intelligence and trend analysis"
        icon={Lightbulb}
      />

      {loading ? (
        <Card>
          <Spinner label="Generating insights…" />
        </Card>
      ) : !data ? (
        <Card>
          <EmptyState title="No insights available" icon={Lightbulb} />
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <StatCard label="Total Students" value={data.dashboard.totalStudents} icon={Users} accent="brand" />
            <StatCard label="Active Students" value={data.dashboard.activeStudents} icon={Users} accent="sky" />
            <StatCard label="Warnings" value={data.dashboard.totalWarnings} icon={AlertTriangle} accent="rose" />
            <StatCard label="Violations" value={data.dashboard.totalViolations} icon={ShieldAlert} accent="violet" />
            <StatCard label="Critical Alerts" value={data.dashboard.criticalAlerts} icon={ShieldAlert} accent="emerald" />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card>
              <h3 className="mb-3 font-semibold text-white">Week-over-Week Activity</h3>
              <div className="flex items-center gap-3">
                <WowIcon size={28} className={wowColor} />
                <div>
                  <p className={`text-2xl font-bold ${wowColor}`}>
                    {wow?.changePercent > 0 ? '+' : ''}
                    {wow?.changePercent ?? 0}%
                  </p>
                  <p className="text-xs text-slate-400">
                    {wow?.thisWeek ?? 0} this week vs {wow?.lastWeek ?? 0} last week
                  </p>
                </div>
              </div>
            </Card>

            <Card>
              <h3 className="mb-3 font-semibold text-white">Session Summary (30d)</h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg bg-white/5 p-3">
                  <p className="text-xs text-slate-500">Total Sessions</p>
                  <p className="text-xl font-bold text-white">{data.sessions.total}</p>
                </div>
                <div className="rounded-lg bg-white/5 p-3">
                  <p className="text-xs text-slate-500">Completed</p>
                  <p className="text-xl font-bold text-white">{data.sessions.completed}</p>
                </div>
                <div className="col-span-2 rounded-lg bg-white/5 p-3">
                  <p className="text-xs text-slate-500">Avg Duration</p>
                  <p className="text-lg font-bold text-white">{fmtDuration(data.sessions.avgDurationSeconds)}</p>
                </div>
              </div>
            </Card>

            <Card>
              <h3 className="mb-3 flex items-center gap-2 font-semibold text-white">
                <Clock size={16} /> Peak Activity Hours
              </h3>
              {data.peakHours.length === 0 ? (
                <p className="text-sm text-slate-500">No activity data yet.</p>
              ) : (
                <ul className="space-y-2">
                  {data.peakHours.map((h) => (
                    <li key={h.hour} className="flex justify-between text-sm">
                      <span className="text-slate-300">{String(h.hour).padStart(2, '0')}:00</span>
                      <span className="font-mono text-brand-300">{h.count} events</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <h3 className="mb-4 font-semibold text-white">Student Risk Distribution</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.riskDistribution}
                      dataKey="count"
                      nameKey="level"
                      cx="50%"
                      cy="50%"
                      outerRadius={90}
                      label={({ level, count }) => (count > 0 ? `${level}: ${count}` : '')}
                    >
                      {data.riskDistribution.map((entry) => (
                        <Cell key={entry.level} fill={RISK_COLORS[entry.level] || RISK_COLORS.Other} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <h3 className="mb-4 flex items-center gap-2 font-semibold text-white">
                <Brain size={16} /> AI Detections by Category (30d)
              </h3>
              <div className="h-64">
                {data.aiDetectionsByCategory.length === 0 ? (
                  <EmptyState title="No AI detections" subtitle="AI vision events appear here." icon={Brain} />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.aiDetectionsByCategory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="category" stroke="#94a3b8" fontSize={11} tickFormatter={prettyLabel} />
                      <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                        {data.aiDetectionsByCategory.map((_, i) => (
                          <Cell key={i} fill={AI_COLORS[i % AI_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <h3 className="mb-3 font-semibold text-white">Top Violation Types</h3>
              {data.topViolations.length === 0 ? (
                <p className="text-sm text-slate-500">No violations recorded.</p>
              ) : (
                <ul className="space-y-2">
                  {data.topViolations.map((v) => (
                    <li key={v.type} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-sm">
                      <span className="text-slate-200">{prettyLabel(v.type)}</span>
                      <span className="font-mono text-rose-300">{v.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <h3 className="mb-3 font-semibold text-white">Highest-Risk Students</h3>
              {data.mostRiskyStudents.length === 0 ? (
                <p className="text-sm text-slate-500">No flagged students.</p>
              ) : (
                <ul className="space-y-2">
                  {data.mostRiskyStudents.map((s) => (
                    <li key={s._id} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-sm">
                      <span className="text-slate-200">
                        {s.name}{' '}
                        <span className="font-mono text-xs text-slate-400">({s.studentId})</span>
                      </span>
                      <AiRiskBadge level={s.riskLevel} score={s.compositeScore} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
