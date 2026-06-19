import { Settings as SettingsIcon, User, Server, Wifi, ShieldCheck, Bot } from 'lucide-react';
import { PageHeader, Card } from '../components/ui/Misc.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useRealtime } from '../context/RealtimeContext.jsx';
import { fmtDateTime } from '../lib/format.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5055/api';
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5055';

const AI_TOOLS = ['ChatGPT', 'Gemini', 'Claude', 'Copilot', 'Perplexity', 'DeepSeek'];

export default function Settings() {
  const { admin, logout } = useAuth();
  const { connected, stats } = useRealtime();

  return (
    <div>
      <PageHeader title="Settings" subtitle="Account, server and detection configuration" icon={SettingsIcon} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <h3 className="mb-4 flex items-center gap-2 font-semibold text-white">
            <User size={16} className="text-brand-300" /> Administrator Profile
          </h3>
          <div className="space-y-3">
            <Row label="Name" value={admin?.name} />
            <Row label="Email" value={admin?.email} />
            <Row label="Role" value={admin?.role} />
            <Row label="Last Login" value={fmtDateTime(admin?.lastLogin)} />
          </div>
          <button onClick={logout} className="btn-danger mt-5 w-full">
            Sign Out
          </button>
        </Card>

        <Card>
          <h3 className="mb-4 flex items-center gap-2 font-semibold text-white">
            <Server size={16} className="text-brand-300" /> Server Connection
          </h3>
          <div className="space-y-3">
            <Row label="API URL" value={API_URL} mono />
            <Row label="Socket URL" value={SOCKET_URL} mono />
            <div className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2.5">
              <span className="flex items-center gap-2 text-sm text-slate-300">
                <Wifi size={15} /> Real-time Status
              </span>
              <span
                className={`badge ${
                  connected
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                }`}
              >
                {connected ? 'Connected' : 'Disconnected'}
              </span>
            </div>
            <Row label="Total Connected" value={stats.totalConnected ?? 0} />
            <Row label="Active Monitoring" value={stats.activeMonitoring ?? 0} />
            <Row label="Screenshots Stored" value={stats.screenshots ?? 0} />
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <h3 className="mb-2 flex items-center gap-2 font-semibold text-white">
            <Bot size={16} className="text-violet-300" /> AI-Assisted Academic Integrity Monitoring
          </h3>
          <p className="mb-4 text-sm text-slate-400">
            The system automatically flags access to the following AI assistants as{' '}
            <span className="font-semibold text-rose-300">HIGH severity</span> violations.
          </p>
          <div className="flex flex-wrap gap-2">
            {AI_TOOLS.map((tool) => (
              <span key={tool} className="badge border border-violet-500/30 bg-violet-500/10 text-violet-200">
                <ShieldCheck size={13} /> {tool}
              </span>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value, mono }) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2.5">
      <span className="text-sm text-slate-400">{label}</span>
      <span className={`text-sm text-slate-200 ${mono ? 'font-mono text-xs' : ''}`}>{value || '—'}</span>
    </div>
  );
}
