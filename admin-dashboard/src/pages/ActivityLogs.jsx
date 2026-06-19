import { useMemo, useState } from 'react';
import { ScrollText, Search } from 'lucide-react';
import { PageHeader, Card, EmptyState } from '../components/ui/Misc.jsx';
import { useRealtime } from '../context/RealtimeContext.jsx';
import { fmtDateTime, prettyLabel } from '../lib/format.js';

const TYPE_COLORS = {
  STUDENT_CONNECTED: 'bg-sky-500/15 text-sky-300',
  STUDENT_APPROVED: 'bg-emerald-500/15 text-emerald-300',
  STUDENT_REJECTED: 'bg-rose-500/15 text-rose-300',
  STUDENT_DISCONNECTED: 'bg-slate-500/15 text-slate-300',
  BROWSER_SWITCH: 'bg-amber-500/15 text-amber-300',
  TAB_SWITCH: 'bg-amber-500/15 text-amber-300',
  WINDOW_MINIMIZED: 'bg-orange-500/15 text-orange-300',
  WINDOW_BLUR: 'bg-orange-500/15 text-orange-300',
  FOCUS_LOST: 'bg-orange-500/15 text-orange-300',
  FOCUS_GAINED: 'bg-emerald-500/15 text-emerald-300',
  APP_SWITCH: 'bg-amber-500/15 text-amber-300',
  UNAUTHORIZED_WEBSITE: 'bg-rose-500/15 text-rose-300',
  MULTI_MONITOR: 'bg-rose-500/15 text-rose-300',
  IDLE: 'bg-slate-500/15 text-slate-300',
  SCREENSHOT_CAPTURED: 'bg-sky-500/15 text-sky-300',
  RECORDING_STARTED: 'bg-rose-500/15 text-rose-300',
  RECORDING_STOPPED: 'bg-slate-500/15 text-slate-300',
  AI_TOOL_DETECTED: 'bg-violet-500/15 text-violet-300',
  WARNING_RAISED: 'bg-rose-500/15 text-rose-300',
  EXAM_ENDED: 'bg-brand-500/15 text-brand-300',
};

export default function ActivityLogs() {
  const { logs } = useRealtime();
  const [query, setQuery] = useState('');
  const [type, setType] = useState('ALL');

  const types = useMemo(() => ['ALL', ...new Set(logs.map((l) => l.type))], [logs]);

  const filtered = logs.filter((l) => {
    const matchType = type === 'ALL' || l.type === type;
    const matchQuery =
      !query ||
      l.message?.toLowerCase().includes(query.toLowerCase()) ||
      l.studentName?.toLowerCase().includes(query.toLowerCase());
    return matchType && matchQuery;
  });

  return (
    <div>
      <PageHeader
        title="Activity Logs"
        subtitle="Real-time stream of all system and monitoring events"
        icon={ScrollText}
        actions={
          <span className="badge bg-white/5 text-slate-300 border border-white/10">{filtered.length} events</span>
        }
      />

      <Card className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by message or student…"
            className="input pl-9"
          />
        </div>
        <select value={type} onChange={(e) => setType(e.target.value)} className="input sm:w-56">
          {types.map((t) => (
            <option key={t} value={t}>
              {t === 'ALL' ? 'All event types' : prettyLabel(t)}
            </option>
          ))}
        </select>
      </Card>

      <Card className="p-0">
        {filtered.length === 0 ? (
          <EmptyState title="No log entries" subtitle="Events stream here as they happen." icon={ScrollText} />
        ) : (
          <div className="max-h-[60vh] overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-ink-850/95 backdrop-blur">
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3 font-medium">Time</th>
                  <th className="px-5 py-3 font-medium">Event</th>
                  <th className="px-5 py-3 font-medium">Student</th>
                  <th className="px-5 py-3 font-medium">Message</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.map((l) => (
                  <tr key={l._id} className="transition hover:bg-white/5">
                    <td className="whitespace-nowrap px-5 py-2.5 font-mono text-xs text-slate-400">
                      {fmtDateTime(l.createdAt)}
                    </td>
                    <td className="px-5 py-2.5">
                      <span className={`badge ${TYPE_COLORS[l.type] || 'bg-white/5 text-slate-300'}`}>
                        {prettyLabel(l.type)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-2.5 text-slate-300">{l.studentName || '—'}</td>
                    <td className="px-5 py-2.5 text-slate-300">{l.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
