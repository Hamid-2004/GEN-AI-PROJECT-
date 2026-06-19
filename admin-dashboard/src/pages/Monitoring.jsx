import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MonitorSmartphone,
  AlertTriangle,
  Circle,
  Globe,
  Maximize2,
  MonitorOff,
  Clock,
} from 'lucide-react';
import { PageHeader, Card, EmptyState, LiveDuration } from '../components/ui/Misc.jsx';
import { useRealtime } from '../context/RealtimeContext.jsx';
import { fmtAgo } from '../lib/format.js';
import { assetUrl } from '../lib/assets.js';

export default function Monitoring() {
  const { activeStudents, frames, screenshots, logs } = useRealtime();
  const navigate = useNavigate();
  const [focused, setFocused] = useState(null);

  const lastActivity = (studentId) =>
    logs.find(
      (l) => l.studentId === studentId && ['BROWSER_SWITCH', 'TAB_SWITCH', 'FOCUS_LOST'].includes(l.type)
    );

  // Prefer the low-latency live frame; fall back to the latest persisted screenshot.
  const previewFor = (s) => {
    const frame = frames[s.studentId];
    if (frame?.image) return { src: frame.image, ts: frame.timestamp, kind: 'frame' };
    const shot = screenshots[s.studentId];
    if (shot?.screenshotPath) return { src: assetUrl(shot.screenshotPath), ts: shot.timestamp, kind: 'shot' };
    return null;
  };

  return (
    <div>
      <PageHeader
        title="Live Monitoring"
        subtitle={`${activeStudents.length} student${activeStudents.length === 1 ? '' : 's'} under live supervision`}
        icon={MonitorSmartphone}
      />

      {activeStudents.length === 0 ? (
        <Card>
          <EmptyState
            title="No students being monitored"
            subtitle="Approved students will appear here with their latest screen capture."
            icon={MonitorOff}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {activeStudents.map((s) => {
            const preview = previewFor(s);
            const activity = lastActivity(s.studentId);
            return (
              <Card key={s._id} className="overflow-hidden p-0">
                <div className="relative aspect-video w-full bg-ink-800">
                  {preview ? (
                    <img src={preview.src} alt={s.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-600">
                      <MonitorOff size={30} />
                      <span className="text-xs">Awaiting screen capture…</span>
                    </div>
                  )}

                  <div className="absolute left-2 top-2 flex items-center gap-1.5 rounded-lg bg-black/60 px-2 py-1 backdrop-blur">
                    <Circle
                      size={8}
                      className={s.online ? 'fill-emerald-400 text-emerald-400 animate-pulse' : 'fill-slate-500 text-slate-500'}
                    />
                    <span className="text-[11px] font-medium text-white">{s.online ? 'LIVE' : 'OFFLINE'}</span>
                  </div>

                  {s.warningCount > 0 && (
                    <div className="absolute right-2 top-2 flex items-center gap-1 rounded-lg bg-rose-600/80 px-2 py-1 backdrop-blur">
                      <AlertTriangle size={12} className="text-white" />
                      <span className="text-[11px] font-bold text-white">{s.warningCount}</span>
                    </div>
                  )}

                  {preview && (
                    <button
                      onClick={() => setFocused({ ...s, image: preview.src })}
                      className="absolute bottom-2 right-2 grid h-8 w-8 place-items-center rounded-lg bg-black/60 text-white backdrop-blur hover:bg-black/80"
                    >
                      <Maximize2 size={14} />
                    </button>
                  )}
                </div>

                <div className="space-y-2 p-4">
                  <div className="flex items-center justify-between">
                    <button
                      onClick={() => navigate(`/students/${s.studentId}`)}
                      className="font-semibold text-white hover:text-brand-300"
                    >
                      {s.name}
                    </button>
                    <span className="font-mono text-xs text-slate-400">{s.studentId}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Globe size={13} className="shrink-0" />
                    <span className="truncate">
                      {activity?.meta?.url || activity?.message || 'No recent browser activity'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Last activity {fmtAgo(s.lastActivity)}</span>
                    <span className="flex items-center gap-1">
                      <Clock size={11} />
                      <LiveDuration start={s.examStartedAt || s.approvedAt} running={s.examStatus === 'in-progress'} />
                    </span>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {focused && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 backdrop-blur"
          onClick={() => setFocused(null)}
        >
          <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-white/10">
            <div className="flex items-center justify-between bg-ink-850 px-4 py-3">
              <p className="font-semibold text-white">
                {focused.name} · <span className="font-mono text-slate-400">{focused.studentId}</span>
              </p>
              <button onClick={() => setFocused(null)} className="btn-ghost px-3 py-1 text-sm">
                Close
              </button>
            </div>
            <img src={focused.image} alt={focused.name} className="w-full" />
          </div>
        </div>
      )}
    </div>
  );
}
