import {
  Users,
  UserPlus,
  MonitorSmartphone,
  AlertTriangle,
  Bot,
  Video,
  Camera,
  Activity,
  ArrowUpRight,
  ShieldAlert,
  Siren,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import StatCard from '../components/ui/StatCard.jsx';
import { Card, EmptyState, PageHeader } from '../components/ui/Misc.jsx';
import { useRealtime } from '../context/RealtimeContext.jsx';
import { fmtAgo, prettyLabel } from '../lib/format.js';

const SEV_COLORS = { LOW: '#38bdf8', MEDIUM: '#fbbf24', HIGH: '#fb923c', CRITICAL: '#f43f5e' };

export default function Dashboard() {
  const { stats, logs, warnings, aiViolations, monitoringStats } = useRealtime();

  const sevCounts = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((sev) => ({
    name: sev,
    value: warnings.filter((w) => w.severity === sev).length,
  }));

  return (
    <div>
      <PageHeader
        title="Dashboard Overview"
        subtitle="Real-time summary of the proctoring system"
        icon={Activity}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Warnings (Today)" value={monitoringStats.totalWarnings ?? 0} icon={AlertTriangle} accent="amber" />
        <StatCard label="Total Violations (Today)" value={monitoringStats.totalViolations ?? 0} icon={ShieldAlert} accent="rose" />
        <StatCard label="Active Monitoring" value={monitoringStats.activeMonitoring ?? stats.activeMonitoring ?? 0} icon={MonitorSmartphone} accent="emerald" />
        <StatCard label="Critical Alerts (Today)" value={monitoringStats.criticalAlerts ?? 0} icon={Siren} accent="rose" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Total Students Connected" value={stats.totalConnected ?? 0} icon={Users} accent="brand" />
        <StatCard label="Pending Requests" value={stats.pendingRequests ?? 0} icon={UserPlus} accent="amber" />
        <StatCard label="Active Monitoring" value={stats.activeMonitoring ?? 0} icon={MonitorSmartphone} accent="emerald" />
        <StatCard label="Warning Events" value={stats.warningEvents ?? 0} icon={AlertTriangle} accent="rose" />
        <StatCard label="AI Violations" value={stats.aiViolations ?? 0} icon={Bot} accent="violet" />
        <StatCard label="Screenshots Captured" value={stats.screenshots ?? 0} icon={Camera} accent="sky" />
        <StatCard label="Recordings Available" value={stats.recordingsAvailable ?? 0} icon={Video} accent="sky" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold text-white">Warnings by Severity</h3>
            <Link to="/warnings" className="text-xs text-brand-300 hover:text-brand-200">
              View all
            </Link>
          </div>
          {warnings.length === 0 ? (
            <EmptyState title="No warnings recorded" subtitle="Violations will appear here in real time." icon={AlertTriangle} />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sevCounts}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                  <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      background: '#0e1428',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: 12,
                      color: '#fff',
                    }}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {sevCounts.map((entry) => (
                      <Cell key={entry.name} fill={SEV_COLORS[entry.name]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold text-white">Recent AI Violations</h3>
            <Link to="/warnings" className="text-xs text-brand-300 hover:text-brand-200">
              <ArrowUpRight size={14} />
            </Link>
          </div>
          {aiViolations.length === 0 ? (
            <EmptyState title="No AI tool usage detected" icon={Bot} />
          ) : (
            <ul className="space-y-3">
              {aiViolations.slice(0, 6).map((v) => (
                <li key={v._id} className="flex items-start gap-3 rounded-xl bg-white/5 p-3">
                  <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-violet-500/20 text-violet-300">
                    <Bot size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-white">
                      {v.tool} · {v.studentName}
                    </p>
                    <p className="truncate text-xs text-slate-400">{v.website}</p>
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-500">{fmtAgo(v.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-6">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold text-white">Live Activity Feed</h3>
            <Link to="/logs" className="text-xs text-brand-300 hover:text-brand-200">
              View all logs
            </Link>
          </div>
          {logs.length === 0 ? (
            <EmptyState title="No activity yet" subtitle="System events will stream here." icon={Activity} />
          ) : (
            <ul className="divide-y divide-white/5">
              {logs.slice(0, 8).map((log) => (
                <li key={log._id} className="flex items-center gap-3 py-2.5">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-brand-400" />
                  <span className="badge bg-white/5 text-slate-300 border border-white/10">
                    {prettyLabel(log.type)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-300">{log.message}</span>
                  <span className="shrink-0 text-[11px] text-slate-500">{fmtAgo(log.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
