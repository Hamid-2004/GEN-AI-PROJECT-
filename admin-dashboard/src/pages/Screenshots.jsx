import { useEffect, useState, useCallback } from 'react';
import { Camera, RefreshCcw, X } from 'lucide-react';
import { PageHeader, Card, EmptyState, Spinner } from '../components/ui/Misc.jsx';
import { useRealtime } from '../context/RealtimeContext.jsx';
import { dataApi } from '../services/api.js';
import { assetUrl } from '../lib/assets.js';
import { fmtDateTime, prettyLabel } from '../lib/format.js';

const EVENT_STYLE = {
  INTERVAL: 'bg-slate-500/15 text-slate-300',
  TAB_SWITCH: 'bg-amber-500/15 text-amber-300',
  FOCUS_LOST: 'bg-orange-500/15 text-orange-300',
  WINDOW_MINIMIZED: 'bg-orange-500/15 text-orange-300',
  AI_TOOL_DETECTED: 'bg-violet-500/15 text-violet-300',
};

export default function Screenshots() {
  const { students, screenshots: liveShots } = useRealtime();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [studentId, setStudentId] = useState('');
  const [violationsOnly, setViolationsOnly] = useState(false);
  const [preview, setPreview] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await dataApi.screenshots({ studentId: studentId || undefined, limit: 120 });
      setItems(data);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    load();
  }, [load]);

  // Prepend newly captured screenshots arriving over the socket
  useEffect(() => {
    const latest = Object.values(liveShots);
    if (!latest.length) return;
    setItems((prev) => {
      const known = new Set(prev.map((p) => p._id));
      const incoming = latest.filter(
        (s) => !known.has(s._id) && (!studentId || s.studentId === studentId)
      );
      if (!incoming.length) return prev;
      return [...incoming, ...prev].slice(0, 200);
    });
  }, [liveShots, studentId]);

  const visible = violationsOnly ? items.filter((s) => s.eventType && s.eventType !== 'INTERVAL') : items;

  return (
    <div>
      <PageHeader
        title="Screenshots"
        subtitle="Evidence captures collected during examinations"
        icon={Camera}
        actions={
          <div className="flex items-center gap-2">
            <select value={studentId} onChange={(e) => setStudentId(e.target.value)} className="input w-48 py-2">
              <option value="">All students</option>
              {students.map((s) => (
                <option key={s._id} value={s.studentId}>
                  {s.name} ({s.studentId})
                </option>
              ))}
            </select>
            <button
              onClick={() => setViolationsOnly((v) => !v)}
              className={`btn px-3 py-2 text-sm ${
                violationsOnly ? 'bg-rose-600 text-white' : 'bg-white/5 text-slate-300 border border-white/10 hover:bg-white/10'
              }`}
            >
              Violations only
            </button>
            <button onClick={load} className="btn-ghost px-3 py-2 text-sm">
              <RefreshCcw size={15} /> Refresh
            </button>
          </div>
        }
      />

      {loading ? (
        <Card>
          <Spinner label="Loading screenshots…" />
        </Card>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState
            title="No screenshots yet"
            subtitle="Evidence screenshots captured by the student app will appear here."
            icon={Camera}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {visible.map((s) => (
            <button
              key={s._id}
              onClick={() => setPreview(s)}
              className="glass-card group overflow-hidden p-0 text-left animate-fade-in"
            >
              <div className="aspect-video w-full bg-ink-800">
                <img
                  src={assetUrl(s.screenshotPath)}
                  alt={s.eventType}
                  className="h-full w-full object-cover transition group-hover:scale-105"
                />
              </div>
              <div className="space-y-1 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-medium text-white">{s.studentName || s.studentId}</span>
                  <span className={`badge ${EVENT_STYLE[s.eventType] || 'bg-white/5 text-slate-300'}`}>
                    {prettyLabel(s.eventType)}
                  </span>
                </div>
                <p className="font-mono text-[11px] text-slate-500">{fmtDateTime(s.timestamp)}</p>
              </div>
            </button>
          ))}
        </div>
      )}

      {preview && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 backdrop-blur"
          onClick={() => setPreview(null)}
        >
          <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-white/10" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between bg-ink-850 px-4 py-3">
              <div>
                <p className="font-semibold text-white">{preview.studentName || preview.studentId}</p>
                <p className="text-xs text-slate-400">
                  {prettyLabel(preview.eventType)} · {fmtDateTime(preview.timestamp)}
                </p>
              </div>
              <button onClick={() => setPreview(null)} className="btn-ghost p-2">
                <X size={16} />
              </button>
            </div>
            <img src={assetUrl(preview.screenshotPath)} alt={preview.eventType} className="w-full" />
          </div>
        </div>
      )}
    </div>
  );
}
