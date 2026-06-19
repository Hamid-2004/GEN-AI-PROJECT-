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
  ShieldAlert,
  Activity,
  ScanFace,
  Siren,
} from 'lucide-react';
import StatCard from '../components/ui/StatCard.jsx';
import { ProctorStateBadge, VerificationBadge } from '../components/ui/Badge.jsx';
import { PageHeader, Card, EmptyState, LiveDuration } from '../components/ui/Misc.jsx';
import { useRealtime } from '../context/RealtimeContext.jsx';
import { fmtAgo } from '../lib/format.js';
import { assetUrl } from '../lib/assets.js';
import LiveMonitorModal from '../components/LiveMonitorModal.jsx';

export default function MonitoringPage() {
  const { activeStudents, frames, webcamFrames, screenshots, logs, monitoringStats, violations, warnings, faceAlerts } =
    useRealtime();
  const navigate = useNavigate();
  const [focusedStudent, setFocusedStudent] = useState(null);

  const lastActivity = (studentId) =>
    logs.find(
      (l) => l.studentId === studentId && ['BROWSER_SWITCH', 'TAB_SWITCH', 'FOCUS_LOST'].includes(l.type)
    );

  const previewFor = (s) => {
    const frame = frames[s.studentId];
    if (frame?.image) return { src: frame.image, ts: frame.timestamp, kind: 'frame' };
    const shot = screenshots[s.studentId];
    if (shot?.screenshotPath) return { src: assetUrl(shot.screenshotPath), ts: shot.timestamp, kind: 'shot' };
    if (s.lastScreenshot) return { src: assetUrl(s.lastScreenshot), ts: s.lastScreenshotAt, kind: 'shot' };
    return null;
  };

  const recentAlerts = [...violations, ...warnings]
    .sort((a, b) => new Date(b.timestamp || b.createdAt) - new Date(a.timestamp || a.createdAt))
    .slice(0, 8);

  return (
    <div>
      <PageHeader
        title="AI Live Monitoring"
        subtitle={`${activeStudents.length} student${activeStudents.length === 1 ? '' : 's'} under live supervision`}
        icon={MonitorSmartphone}
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Warnings"
          value={monitoringStats.totalWarnings ?? 0}
          icon={AlertTriangle}
          accent="amber"
        />
        <StatCard
          label="Total Violations"
          value={monitoringStats.totalViolations ?? 0}
          icon={ShieldAlert}
          accent="rose"
        />
        <StatCard
          label="Active Monitoring"
          value={monitoringStats.activeMonitoring ?? activeStudents.length}
          icon={Activity}
          accent="emerald"
        />
        <StatCard
          label="Critical Alerts"
          value={monitoringStats.criticalAlerts ?? 0}
          icon={Siren}
          accent="rose"
        />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h3 className="mb-4 font-semibold text-white">Live Warning Feed</h3>
          {(recentAlerts.length === 0 && faceAlerts.length === 0) ? (
            <EmptyState title="No alerts yet" subtitle="Warnings and violations appear here instantly." icon={AlertTriangle} />
          ) : (
            <ul className="divide-y divide-white/5">
              {faceAlerts.slice(0, 4).map((f, i) => (
                <li key={`face-${i}`} className="flex items-center gap-3 py-2.5">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-violet-400" />
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-300">
                    <span className="font-medium text-white">{f.studentName || f.studentId}</span>
                    {' · '}
                    {f.faceCount === 0 ? 'Face missing' : f.faceCount > 1 ? `${f.faceCount} faces` : 'Face detected'}
                  </span>
                </li>
              ))}
              {recentAlerts.map((item) => (
                <li key={item._id} className="flex items-center gap-3 py-2.5">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      item.severity === 'CRITICAL' || item.severity === 'HIGH'
                        ? 'bg-red-400'
                        : item.severity === 'MEDIUM'
                          ? 'bg-orange-400'
                          : 'bg-yellow-400'
                    }`}
                  />
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-300">
                    <span className="font-medium text-white">{item.studentName}</span>
                    {' · '}
                    {item.message || item.type}
                  </span>
                  <span className="shrink-0 text-[11px] text-slate-500">
                    {fmtAgo(item.timestamp || item.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h3 className="mb-4 font-semibold text-white">Student Status</h3>
          {activeStudents.length === 0 ? (
            <EmptyState title="No active students" icon={MonitorOff} />
          ) : (
            <ul className="space-y-2">
              {activeStudents.map((s) => (
                <li
                  key={s._id}
                  className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{s.name}</p>
                    <p className="font-mono text-[11px] text-slate-500">{s.studentId}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <ProctorStateBadge state={s.proctorState || (s.online ? 'MONITORING' : 'DISCONNECTED')} />
                    <VerificationBadge status={s.verificationStatus} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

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
            const webcam = webcamFrames[s.studentId];
            const activity = lastActivity(s.studentId);
            return (
              <Card key={s._id} className="overflow-hidden p-0">
                <div className="relative aspect-video w-full bg-ink-800">
                  {preview ? (
                    <img
                      key={preview.ts || preview.kind}
                      src={preview.src}
                      alt={s.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-600">
                      <MonitorOff size={30} />
                      <span className="text-xs">Awaiting screen capture…</span>
                    </div>
                  )}

                  {webcam?.image && (
                    <div className="absolute bottom-2 left-2 w-20 overflow-hidden rounded-lg border border-white/20 bg-black shadow-lg sm:w-24">
                      <div className="flex items-center gap-1 bg-black/70 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300">
                        <ScanFace size={10} /> Cam
                      </div>
                      <img
                        key={webcam.timestamp}
                        src={webcam.image}
                        alt={`${s.name} webcam`}
                        className="aspect-[4/3] w-full object-cover"
                      />
                    </div>
                  )}

                  <div className="absolute left-2 top-2 flex items-center gap-1.5 rounded-lg bg-black/60 px-2 py-1 backdrop-blur">
                    <Circle
                      size={8}
                      className={
                        s.online
                          ? 'fill-emerald-400 text-emerald-400 animate-pulse'
                          : 'fill-slate-500 text-slate-500'
                      }
                    />
                    <ProctorStateBadge state={s.proctorState || (s.online ? 'MONITORING' : 'DISCONNECTED')} />
                  </div>

                  {(s.violationCount > 0 || s.warningCount > 0) && (
                    <div className="absolute right-2 top-2 flex items-center gap-1 rounded-lg bg-rose-600/80 px-2 py-1 backdrop-blur">
                      <AlertTriangle size={12} className="text-white" />
                      <span className="text-[11px] font-bold text-white">
                        {(s.violationCount || 0) + (s.warningCount || 0)}
                      </span>
                    </div>
                  )}

                  {(preview || webcam?.image) && (
                    <button
                      type="button"
                      onClick={() => setFocusedStudent(s)}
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

      {focusedStudent && (
        <LiveMonitorModal
          student={focusedStudent}
          screenFrame={frames[focusedStudent.studentId]}
          webcamFrame={webcamFrames[focusedStudent.studentId]}
          onClose={() => setFocusedStudent(null)}
        />
      )}
    </div>
  );
}
