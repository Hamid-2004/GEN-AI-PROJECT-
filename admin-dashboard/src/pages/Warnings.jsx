import { useState } from 'react';
import { AlertTriangle, Bot, Check, ShieldAlert } from 'lucide-react';
import { PageHeader, Card, EmptyState } from '../components/ui/Misc.jsx';
import { SeverityBadge } from '../components/ui/Badge.jsx';
import { useRealtime } from '../context/RealtimeContext.jsx';
import { dataApi } from '../services/api.js';
import { fmtDateTime, prettyLabel } from '../lib/format.js';

export default function Warnings() {
  const { warnings } = useRealtime();
  const [tab, setTab] = useState('all');
  const [acked, setAcked] = useState({});

  async function acknowledge(id) {
    try {
      await dataApi.ackWarning(id);
      setAcked((p) => ({ ...p, [id]: true }));
    } catch {
      /* ignore */
    }
  }

  const aiOnly = warnings.filter((w) => w.type === 'AI_TOOL_DETECTED');
  const list = tab === 'ai' ? aiOnly : warnings;

  return (
    <div>
      <PageHeader
        title="Warnings & Violations"
        subtitle="Suspicious behaviour and academic-integrity events"
        icon={ShieldAlert}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <TabButton active={tab === 'all'} onClick={() => setTab('all')} icon={AlertTriangle}>
          All Warnings ({warnings.length})
        </TabButton>
        <TabButton active={tab === 'ai'} onClick={() => setTab('ai')} icon={Bot}>
          AI Tool Violations ({aiOnly.length})
        </TabButton>
      </div>

      <Card className="p-0">
        {list.length === 0 ? (
          <EmptyState
            title={tab === 'ai' ? 'No AI tool usage detected' : 'No warnings recorded'}
            subtitle="Violations appear here in real time as students are monitored."
            icon={tab === 'ai' ? Bot : AlertTriangle}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3 font-medium">Student</th>
                  <th className="px-5 py-3 font-medium">Event</th>
                  <th className="px-5 py-3 font-medium">Detail</th>
                  <th className="px-5 py-3 font-medium">Severity</th>
                  <th className="px-5 py-3 font-medium">Timestamp</th>
                  <th className="px-5 py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {list.map((w) => (
                  <tr key={w._id} className="transition hover:bg-white/5">
                    <td className="px-5 py-3">
                      <p className="font-medium text-white">{w.studentName || '—'}</p>
                      <p className="font-mono text-xs text-slate-400">{w.studentId}</p>
                    </td>
                    <td className="px-5 py-3">
                      <span className="inline-flex items-center gap-1.5 text-slate-200">
                        {w.type === 'AI_TOOL_DETECTED' && <Bot size={14} className="text-violet-300" />}
                        {prettyLabel(w.type)}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-slate-300">
                      {w.website ? <span className="font-mono text-xs text-violet-300">{w.website}</span> : w.message || '—'}
                    </td>
                    <td className="px-5 py-3"><SeverityBadge severity={w.severity} /></td>
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-slate-400">
                      {fmtDateTime(w.createdAt)}
                    </td>
                    <td className="px-5 py-3">
                      {w.acknowledged || acked[w._id] ? (
                        <span className="badge bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          <Check size={12} /> Reviewed
                        </span>
                      ) : (
                        <button onClick={() => acknowledge(w._id)} className="btn-ghost px-2.5 py-1 text-xs">
                          Acknowledge
                        </button>
                      )}
                    </td>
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

function TabButton({ active, onClick, icon: Icon, children }) {
  return (
    <button
      onClick={onClick}
      className={`btn ${active ? 'bg-brand-600 text-white shadow-glow' : 'bg-white/5 text-slate-300 border border-white/10 hover:bg-white/10'}`}
    >
      <Icon size={15} /> {children}
    </button>
  );
}
