import { useEffect, useMemo, useState } from 'react';
import { History, RefreshCcw, LogIn, Check, X, FileText, Download, BookOpenCheck, UserPlus } from 'lucide-react';
import { PageHeader, Card, EmptyState, Spinner } from '../components/ui/Misc.jsx';
import { dataApi } from '../services/api.js';
import { fmtDateTime, prettyLabel } from '../lib/format.js';

const ACTION_META = {
  LOGIN: { icon: LogIn, cls: 'bg-sky-500/15 text-sky-300' },
  APPROVE_STUDENT: { icon: Check, cls: 'bg-emerald-500/15 text-emerald-300' },
  REJECT_STUDENT: { icon: X, cls: 'bg-rose-500/15 text-rose-300' },
  REPORT_GENERATED: { icon: FileText, cls: 'bg-brand-500/15 text-brand-300' },
  REPORT_DOWNLOAD: { icon: Download, cls: 'bg-brand-500/15 text-brand-300' },
  EXPORT_DATA: { icon: Download, cls: 'bg-violet-500/15 text-violet-300' },
  EXAM_CREATE: { icon: BookOpenCheck, cls: 'bg-emerald-500/15 text-emerald-300' },
  EXAM_UPDATE: { icon: BookOpenCheck, cls: 'bg-amber-500/15 text-amber-300' },
  EXAM_DELETE: { icon: BookOpenCheck, cls: 'bg-rose-500/15 text-rose-300' },
  ASSIGN_STUDENT: { icon: UserPlus, cls: 'bg-sky-500/15 text-sky-300' },
  UNASSIGN_STUDENT: { icon: UserPlus, cls: 'bg-slate-500/15 text-slate-300' },
  ACK_WARNING: { icon: Check, cls: 'bg-amber-500/15 text-amber-300' },
};

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState('ALL');

  async function load() {
    setLoading(true);
    try {
      setLogs(await dataApi.adminLogs({ limit: 500 }));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const actions = useMemo(() => ['ALL', ...new Set(logs.map((l) => l.action))], [logs]);
  const filtered = action === 'ALL' ? logs : logs.filter((l) => l.action === action);

  return (
    <div>
      <PageHeader
        title="Admin Audit Logs"
        subtitle="Accountability trail of all administrator actions"
        icon={History}
        actions={
          <div className="flex items-center gap-2">
            <select value={action} onChange={(e) => setAction(e.target.value)} className="input w-48 py-2">
              {actions.map((a) => (
                <option key={a} value={a}>{a === 'ALL' ? 'All actions' : prettyLabel(a)}</option>
              ))}
            </select>
            <button onClick={load} className="btn-ghost px-3 py-2 text-sm">
              <RefreshCcw size={15} /> Refresh
            </button>
          </div>
        }
      />

      <Card className="p-0">
        {loading ? (
          <Spinner label="Loading audit logs…" />
        ) : filtered.length === 0 ? (
          <EmptyState title="No admin actions logged" subtitle="Logins, approvals and exports appear here." icon={History} />
        ) : (
          <div className="max-h-[65vh] overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-ink-850/95 backdrop-blur">
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3 font-medium">Time</th>
                  <th className="px-5 py-3 font-medium">Admin</th>
                  <th className="px-5 py-3 font-medium">Action</th>
                  <th className="px-5 py-3 font-medium">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.map((l) => {
                  const meta = ACTION_META[l.action] || { icon: History, cls: 'bg-white/5 text-slate-300' };
                  const Icon = meta.icon;
                  return (
                    <tr key={l._id} className="transition hover:bg-white/5">
                      <td className="whitespace-nowrap px-5 py-2.5 font-mono text-xs text-slate-400">{fmtDateTime(l.createdAt)}</td>
                      <td className="whitespace-nowrap px-5 py-2.5">
                        <p className="text-slate-200">{l.adminName}</p>
                        <p className="text-xs text-slate-500">{l.adminEmail}</p>
                      </td>
                      <td className="px-5 py-2.5">
                        <span className={`badge ${meta.cls}`}>
                          <Icon size={12} /> {prettyLabel(l.action)}
                        </span>
                      </td>
                      <td className="px-5 py-2.5 text-slate-300">{l.detail || l.target || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
