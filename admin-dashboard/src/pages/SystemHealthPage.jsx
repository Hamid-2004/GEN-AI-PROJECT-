import { useEffect, useState, useCallback } from 'react';
import { Activity, Cpu, HardDrive, Users, Wifi, RefreshCcw, Server } from 'lucide-react';
import { PageHeader, Card, Spinner, EmptyState } from '../components/ui/Misc.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import { dataApi } from '../services/api.js';
import { useRealtime } from '../context/RealtimeContext.jsx';

function UsageBar({ value, max, color = 'bg-brand-500' }) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="h-2 overflow-hidden rounded-full bg-white/10">
      <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export default function SystemHealthPage() {
  const { connected: socketConnected, stats } = useRealtime();
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await dataApi.performanceHealth();
      setMetrics(data);
    } catch {
      setError('Unable to load performance metrics');
      setMetrics(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [load]);

  const mem = metrics?.memory;
  const cpu = metrics?.cpu;
  const conn = metrics?.connections;
  const scale = metrics?.scaleProfile;

  return (
    <div>
      <PageHeader
        title="System Health"
        subtitle="Real-time server performance and connection monitoring"
        icon={Activity}
        actions={
          <button onClick={load} className="btn-ghost px-3 py-2 text-sm">
            <RefreshCcw size={14} /> Refresh
          </button>
        }
      />

      {loading && !metrics ? (
        <Card>
          <Spinner label="Loading system metrics…" />
        </Card>
      ) : error ? (
        <Card>
          <EmptyState title={error} subtitle="Ensure the server is running and you are logged in." icon={Server} />
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`badge ${metrics?.status === 'ok' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-orange-500/15 text-orange-300 border border-orange-500/30'}`}
            >
              {metrics?.status === 'ok' ? 'Healthy' : 'Degraded'}
            </span>
            <span className="badge bg-brand-500/15 text-brand-300 border border-brand-500/30">
              Scale: {scale?.label || metrics?.scaleTier || '100+'}
            </span>
            <span className={`badge ${socketConnected ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-red-500/15 text-red-300 border border-red-500/30'}`}>
              Dashboard Socket: {socketConnected ? 'Connected' : 'Disconnected'}
            </span>
            <span className="text-xs text-slate-500">
              Uptime: {Math.floor((metrics?.uptimeSeconds || 0) / 3600)}h{' '}
              {Math.floor(((metrics?.uptimeSeconds || 0) % 3600) / 60)}m · DB: {metrics?.database?.status}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard
              label="RAM (RSS)"
              value={`${mem?.rssMb ?? 0} MB`}
              icon={HardDrive}
              accent="brand"
            />
            <StatCard
              label="Heap Used"
              value={`${mem?.heapUsedMb ?? 0} MB`}
              icon={HardDrive}
              accent="sky"
            />
            <StatCard
              label="CPU Load (1m)"
              value={`${cpu?.loadAvg1m ?? 0}`}
              icon={Cpu}
              accent="violet"
            />
            <StatCard
              label="Events / sec"
              value={metrics?.throughput?.eventsPerSecond ?? 0}
              icon={Activity}
              accent="emerald"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <h3 className="mb-4 flex items-center gap-2 font-semibold text-white">
                <HardDrive size={16} /> Memory Usage
              </h3>
              <div className="space-y-4">
                <MetricRow label="RSS" value={`${mem?.rssMb ?? 0} MB`} bar={mem?.rssMb} max={mem?.heapLimitMb || 512} />
                <MetricRow label="Heap Used" value={`${mem?.heapUsedMb ?? 0} MB`} bar={mem?.heapUsedMb} max={mem?.heapTotalMb || 256} color="bg-sky-500" />
                <MetricRow label="Heap Total" value={`${mem?.heapTotalMb ?? 0} MB`} bar={mem?.heapTotalMb} max={mem?.heapLimitMb || 512} color="bg-violet-500" />
                <MetricRow label="External" value={`${mem?.externalMb ?? 0} MB`} bar={mem?.externalMb} max={128} color="bg-orange-500" />
              </div>
            </Card>

            <Card>
              <h3 className="mb-4 flex items-center gap-2 font-semibold text-white">
                <Cpu size={16} /> CPU Usage
              </h3>
              <div className="space-y-4">
                <MetricRow label="Load (1 min)" value={cpu?.loadAvg1m ?? 0} bar={cpu?.loadAvg1m} max={cpu?.cores || 4} />
                <MetricRow label="Load (5 min)" value={cpu?.loadAvg5m ?? 0} bar={cpu?.loadAvg5m} max={cpu?.cores || 4} color="bg-sky-500" />
                <MetricRow label="Load (15 min)" value={cpu?.loadAvg15m ?? 0} bar={cpu?.loadAvg15m} max={cpu?.cores || 4} color="bg-violet-500" />
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">CPU Cores</span>
                  <span className="font-mono text-white">{cpu?.cores ?? '—'}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Estimated Usage</span>
                  <span className="font-mono text-white">{cpu?.usagePercent ?? 0}%</span>
                </div>
              </div>
            </Card>
          </div>

          <Card>
            <h3 className="mb-4 flex items-center gap-2 font-semibold text-white">
              <Wifi size={16} /> Active Connections
            </h3>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <ConnTile label="Total Sockets" value={conn?.total ?? 0} />
              <ConnTile label="Active Students" value={conn?.activeStudents ?? stats.liveStudents ?? 0} accent="text-brand-300" />
              <ConnTile label="Active Admins" value={conn?.activeAdmins ?? 0} accent="text-emerald-300" />
              <ConnTile label="Socket.IO" value={metrics?.socketio === 'up' ? 'UP' : 'DOWN'} accent={metrics?.socketio === 'up' ? 'text-emerald-300' : 'text-red-300'} />
            </div>
          </Card>

          <Card>
            <h3 className="mb-3 font-semibold text-white">Scale Configuration</h3>
            <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
              <Info label="Current Tier" value={scale?.label || `${metrics?.scaleTier}+ Students`} />
              <Info label="Max Recommended" value={scale?.maxRecommended ?? '—'} />
              <Info label="Stats Debounce" value={`${scale?.statsDebounceMs ?? 2000}ms`} />
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Set <code className="text-slate-400">SCALE_TIER=100|500|1000</code> in server .env for production tuning.
              See PERFORMANCE.md for stress test instructions.
            </p>
          </Card>
        </div>
      )}
    </div>
  );
}

function MetricRow({ label, value, bar, max, color }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono text-white">{value}</span>
      </div>
      {bar !== undefined && <UsageBar value={bar} max={max} color={color} />}
    </div>
  );
}

function ConnTile({ label, value, accent = 'text-white' }) {
  return (
    <div className="rounded-xl bg-white/5 p-4 text-center">
      <Users size={18} className="mx-auto text-slate-500" />
      <p className={`mt-2 text-2xl font-bold ${accent}`}>{value}</p>
      <p className="text-xs text-slate-400">{label}</p>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div className="rounded-lg bg-white/5 p-3">
      <p className="text-[11px] uppercase tracking-wider text-slate-500">{label}</p>
      <p className="mt-0.5 font-medium text-white">{value}</p>
    </div>
  );
}
