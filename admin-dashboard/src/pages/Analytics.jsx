import { useEffect, useMemo, useState } from 'react';
import {
  LineChart as LineChartIcon,
  Users,
  UserCheck,
  AlertTriangle,
  ShieldAlert,
  Siren,
  Download,
  FileText,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  Legend,
} from 'recharts';
import { PageHeader, Card, Spinner, EmptyState } from '../components/ui/Misc.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import { AiRiskBadge } from '../components/ui/Badge.jsx';
import { dataApi, downloadCsv } from '../services/api.js';
import { API_URL } from '../services/api.js';
import { prettyLabel } from '../lib/format.js';

const SEV_COLORS = { LOW: '#38bdf8', MEDIUM: '#fbbf24', HIGH: '#fb923c', CRITICAL: '#f43f5e' };
const tooltipStyle = {
  background: '#0e1428',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: 12,
  color: '#fff',
};

const PERIOD_LABELS = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' };

function formatTick(date, period) {
  if (period === 'monthly') return date.slice(0, 7);
  if (period === 'weekly') return date.slice(5);
  return date.slice(5);
}

export default function Analytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('daily');
  const [rankSort, setRankSort] = useState('risk');

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([dataApi.analytics(30, period), dataApi.rankings(rankSort, 20)])
      .then(([analytics, rankings]) => {
        if (!active) return;
        setData({ ...analytics, rankings: rankings.rankings });
      })
      .catch(() => active && setData(null))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [period, rankSort]);

  const activityChart = useMemo(() => {
    if (!data?.trends) return [];
    return data.trends.combined || data.trends.activity || [];
  }, [data]);

  async function downloadAnalyticsPdf() {
    const token = localStorage.getItem('proctor_token');
    const res = await fetch(`${API_URL}/analytics/export/pdf?period=${period}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `analytics-${period}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <PageHeader
        title="Analytics"
        subtitle="System-wide examination and integrity insights"
        icon={LineChartIcon}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select value={period} onChange={(e) => setPeriod(e.target.value)} className="input w-36 py-2">
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
            <button
              onClick={() => downloadCsv('/export/analytics-summary.csv', 'analytics-summary.csv')}
              className="btn-ghost px-3 py-2 text-sm"
            >
              <Download size={15} /> CSV
            </button>
            <button onClick={downloadAnalyticsPdf} className="btn-ghost px-3 py-2 text-sm">
              <FileText size={15} /> PDF
            </button>
          </div>
        }
      />

      {loading ? (
        <Card>
          <Spinner label="Crunching analytics…" />
        </Card>
      ) : !data ? (
        <Card>
          <EmptyState title="No analytics available" icon={LineChartIcon} />
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <StatCard label="Total Students" value={data.dashboard?.totalStudents ?? data.totals.totalStudents} icon={Users} accent="brand" />
            <StatCard label="Active Students" value={data.dashboard?.activeStudents ?? 0} icon={UserCheck} accent="sky" />
            <StatCard label="Warnings" value={data.dashboard?.totalWarnings ?? data.totals.totalWarnings} icon={AlertTriangle} accent="rose" />
            <StatCard label="Violations" value={data.dashboard?.totalViolations ?? data.totals.totalViolations} icon={ShieldAlert} accent="violet" />
            <StatCard label="Critical Alerts" value={data.dashboard?.criticalAlerts ?? data.totals.criticalAlerts} icon={Siren} accent="emerald" />
          </div>

          <Card>
            <h3 className="mb-4 font-semibold text-white">{PERIOD_LABELS[period]} Activity</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activityChart}>
                  <defs>
                    <linearGradient id="actGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#60a5fa" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="#60a5fa" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickFormatter={(d) => formatTick(d, period)} />
                  <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="count" name="Events" stroke="#60a5fa" fill="url(#actGrad)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <h3 className="mb-4 font-semibold text-white">Warning Trends</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.trends.warnings}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickFormatter={(d) => formatTick(d, period)} />
                    <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Area type="monotone" dataKey="count" stroke="#fb7185" fill="#fb718533" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <h3 className="mb-4 font-semibold text-white">Violation Trends</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.trends.violations}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickFormatter={(d) => formatTick(d, period)} />
                    <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Line type="monotone" dataKey="count" stroke="#f97316" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <h3 className="mb-4 font-semibold text-white">Top Violations</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.violationAnalytics?.topViolations || []} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis type="number" allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                    <YAxis type="category" dataKey="type" stroke="#94a3b8" fontSize={10} width={120} tickFormatter={prettyLabel} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="count" fill="#a78bfa" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <h3 className="mb-4 font-semibold text-white">Warnings by Severity</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.severityDistribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="severity" stroke="#94a3b8" fontSize={11} />
                    <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {data.severityDistribution.map((e) => (
                        <Cell key={e.severity} fill={SEV_COLORS[e.severity]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <Card className="p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3">
              <h3 className="font-semibold text-white">Student Rankings</h3>
              <div className="flex items-center gap-2">
                <select value={rankSort} onChange={(e) => setRankSort(e.target.value)} className="input w-40 py-2 text-sm">
                  <option value="risk">Risk Score</option>
                  <option value="violations">Violations</option>
                  <option value="warnings">Warnings</option>
                </select>
                <button
                  onClick={() => downloadCsv(`/export/rankings.csv?sortBy=${rankSort}`, `rankings-${rankSort}.csv`)}
                  className="btn-ghost px-3 py-2 text-sm"
                >
                  <Download size={14} /> Export
                </button>
              </div>
            </div>
            {!data.rankings?.length ? (
              <p className="px-5 py-6 text-sm text-slate-500">No ranked students yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                      <th className="px-5 py-3 font-medium">Rank</th>
                      <th className="px-5 py-3 font-medium">Student</th>
                      <th className="px-5 py-3 font-medium">Risk Score</th>
                      <th className="px-5 py-3 font-medium">Violations</th>
                      <th className="px-5 py-3 font-medium">Warnings</th>
                      <th className="px-5 py-3 font-medium">AI Flags</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {data.rankings.map((s) => (
                      <tr key={s._id} className="transition hover:bg-white/5">
                        <td className="px-5 py-3 font-mono text-slate-400">#{s.rank}</td>
                        <td className="px-5 py-3">
                          <p className="font-medium text-white">{s.name}</p>
                          <p className="font-mono text-xs text-slate-400">{s.studentId}</p>
                        </td>
                        <td className="px-5 py-3">
                          <AiRiskBadge level={s.riskLevel} score={s.compositeScore} />
                        </td>
                        <td className="px-5 py-3 text-slate-300">{s.violationCount ?? 0}</td>
                        <td className="px-5 py-3 text-slate-300">{s.warningCount ?? 0}</td>
                        <td className="px-5 py-3 text-slate-300">{s.aiViolationCount ?? 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card>
            <h3 className="mb-3 font-semibold text-white">Most Risky Students</h3>
            {(data.violationAnalytics?.mostRiskyStudents || []).length === 0 ? (
              <p className="text-sm text-slate-500">No flagged students yet.</p>
            ) : (
              <ul className="space-y-2">
                {data.violationAnalytics.mostRiskyStudents.map((s) => (
                  <li key={s._id} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-sm">
                    <span className="text-slate-200">
                      {s.name} <span className="font-mono text-xs text-slate-400">({s.studentId})</span>
                    </span>
                    <span className="flex items-center gap-4 text-xs">
                      <AiRiskBadge level={s.riskLevel} score={s.compositeScore} />
                      <span className="text-rose-300">{s.violationCount ?? 0} violations</span>
                      <span className="text-orange-300">{s.warningCount ?? 0} warnings</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
