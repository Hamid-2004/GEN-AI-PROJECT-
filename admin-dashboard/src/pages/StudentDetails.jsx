import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Globe,
  AlertTriangle,
  Camera,
  Activity,
  Video,
  Circle,
  Bot,
  Clock,
} from 'lucide-react';
import { PageHeader, Card, EmptyState, LiveDuration } from '../components/ui/Misc.jsx';
import { StatusBadge, SeverityBadge, RiskBadge } from '../components/ui/Badge.jsx';
import { useRealtime } from '../context/RealtimeContext.jsx';
import { dataApi } from '../services/api.js';
import { assetUrl } from '../lib/assets.js';
import { fmtDateTime, fmtAgo, prettyLabel, riskLevel } from '../lib/format.js';

export default function StudentDetails() {
  const { studentId } = useParams();
  const navigate = useNavigate();
  const { students, warnings, logs, frames, webcamFrames, screenshots } = useRealtime();
  const [timeline, setTimeline] = useState([]);

  const student = students.find((s) => s.studentId === studentId);

  useEffect(() => {
    let active = true;
    dataApi
      .timeline(studentId)
      .then((t) => active && setTimeline(t))
      .catch(() => active && setTimeline([]));
    return () => {
      active = false;
    };
  }, [studentId, logs.length]);

  if (!student) {
    return (
      <div>
        <BackBtn onClick={() => navigate(-1)} />
        <Card>
          <EmptyState title="Student not found" subtitle="They may not have connected yet." icon={Activity} />
        </Card>
      </div>
    );
  }

  const studentWarnings = warnings.filter((w) => w.studentId === studentId);
  const studentLogs = logs.filter((l) => l.studentId === studentId);

  const riskScore =
    studentLogs.filter((l) => l.type === 'FOCUS_LOST').length * 5 +
    studentLogs.filter((l) => l.type === 'TAB_SWITCH').length * 10 +
    studentLogs.filter((l) => l.type === 'BROWSER_SWITCH').length * 10 +
    (student.aiViolationCount || 0) * 25;
  const risk = riskLevel(riskScore);

  const frame = frames[studentId];
  const webcam = webcamFrames[studentId];
  const shot = screenshots[studentId];
  const preview = frame?.image || (shot?.screenshotPath && assetUrl(shot.screenshotPath));

  return (
    <div>
      <BackBtn onClick={() => navigate(-1)} />
      <PageHeader
        title={student.name}
        subtitle={`${student.email} · ${student.studentId}`}
        icon={Activity}
        actions={
          <div className="flex items-center gap-2">
            <RiskBadge level={risk} score={riskScore} />
            <StatusBadge status={student.status} />
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Live preview + info */}
        <div className="space-y-6 lg:col-span-1">
          <Card className="p-0 overflow-hidden">
            <div className="relative aspect-video w-full bg-ink-800">
              {preview ? (
                <img
                  key={frame?.timestamp || 'screen'}
                  src={preview}
                  alt={`${student.name} screen`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-slate-600">
                  <Camera size={28} />
                </div>
              )}
              {webcam?.image && (
                <div className="absolute bottom-2 right-2 w-24 overflow-hidden rounded-lg border border-white/20 bg-black shadow-lg">
                  <div className="bg-black/70 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300">Webcam</div>
                  <img
                    key={webcam.timestamp}
                    src={webcam.image}
                    alt={`${student.name} face`}
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
              )}
              <div className="absolute left-2 top-2 flex items-center gap-1.5 rounded-lg bg-black/60 px-2 py-1">
                <Circle
                  size={8}
                  className={student.online ? 'fill-emerald-400 text-emerald-400 animate-pulse' : 'fill-slate-500 text-slate-500'}
                />
                <span className="text-[11px] font-medium text-white">{student.online ? 'LIVE' : 'OFFLINE'}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 p-4">
              <Info label="IP Address" value={student.ipAddress} mono />
              <Info label="OS" value={student.os} />
              <Info label="Device" value={student.deviceName} />
              <Info label="Login" value={fmtDateTime(student.loginTime)} />
            </div>
          </Card>

          <Card>
            <h4 className="mb-3 font-semibold text-white">Live Status</h4>
            <div className="space-y-2 text-sm">
              <StatusRow label="Exam" node={<StatusBadge status={student.examStatus} />} />
              <StatusRow label="Monitoring" node={<StatusBadge status={student.monitoringStatus} />} />
              <StatusRow label="Recording" node={<StatusBadge status={student.recordingStatus} />} />
              <StatusRow
                label="Duration"
                node={
                  <span className="flex items-center gap-1 text-sm">
                    <Clock size={13} className="text-slate-400" />
                    <LiveDuration start={student.examStartedAt || student.approvedAt} running={student.examStatus === 'in-progress'} />
                  </span>
                }
              />
              <StatusRow label="Last Activity" node={<span className="text-xs text-slate-300">{fmtAgo(student.lastActivity)}</span>} />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <Stat label="Warnings" value={student.warningCount || 0} icon={AlertTriangle} accent="text-rose-300" />
              <Stat label="AI" value={student.aiViolationCount || 0} icon={Bot} accent="text-violet-300" />
              <Stat label="Shots" value={student.screenshotCount || 0} icon={Camera} accent="text-sky-300" />
            </div>
          </Card>
        </div>

        {/* Feeds */}
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <h4 className="mb-3 flex items-center gap-2 font-semibold text-white">
              <AlertTriangle size={16} className="text-rose-300" /> Warnings ({studentWarnings.length})
            </h4>
            {studentWarnings.length === 0 ? (
              <p className="text-sm text-slate-500">No warnings raised.</p>
            ) : (
              <ul className="max-h-56 space-y-2 overflow-y-auto">
                {studentWarnings.map((w) => (
                  <li key={w._id} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-sm">
                    <span className="text-slate-200">
                      {w.type === 'AI_TOOL_DETECTED' && <Bot size={13} className="mr-1 inline text-violet-300" />}
                      {prettyLabel(w.type)} {w.website ? `· ${w.website}` : ''}
                    </span>
                    <div className="flex items-center gap-2">
                      <SeverityBadge severity={w.severity} />
                      <span className="font-mono text-[11px] text-slate-500">{fmtAgo(w.createdAt)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <h4 className="mb-3 flex items-center gap-2 font-semibold text-white">
              <Globe size={16} className="text-brand-300" /> Activity Feed
            </h4>
            {studentLogs.length === 0 ? (
              <p className="text-sm text-slate-500">No activity recorded.</p>
            ) : (
              <ul className="max-h-72 divide-y divide-white/5 overflow-y-auto">
                {studentLogs.slice(0, 40).map((l) => (
                  <li key={l._id} className="flex items-center gap-3 py-2">
                    <span className="badge bg-white/5 text-slate-300 border border-white/10">{prettyLabel(l.type)}</span>
                    <span className="min-w-0 flex-1 truncate text-sm text-slate-300">{l.message}</span>
                    <span className="shrink-0 font-mono text-[11px] text-slate-500">{fmtAgo(l.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <h4 className="mb-3 font-semibold text-white">Exam Timeline</h4>
            {timeline.length === 0 ? (
              <p className="text-sm text-slate-500">No timeline entries yet.</p>
            ) : (
              <ol className="relative max-h-72 space-y-3 overflow-y-auto border-l border-white/10 pl-5">
                {timeline.map((t) => (
                  <li key={t._id} className="relative">
                    <span className="absolute -left-[23px] top-1 h-3 w-3 rounded-full border-2 border-ink-900 bg-brand-400" />
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm text-slate-200">{t.event}</span>
                      <span className="shrink-0 font-mono text-xs text-slate-500">{fmtDateTime(t.timestamp)}</span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function BackBtn({ onClick }) {
  return (
    <button onClick={onClick} className="btn-ghost mb-4 px-3 py-2 text-sm">
      <ArrowLeft size={15} /> Back
    </button>
  );
}

function Info({ label, value, mono }) {
  return (
    <div className="rounded-lg bg-white/5 p-2.5">
      <p className="text-[11px] uppercase tracking-wider text-slate-500">{label}</p>
      <p className={`mt-0.5 truncate text-sm text-slate-200 ${mono ? 'font-mono text-xs' : ''}`}>{value || '—'}</p>
    </div>
  );
}

function StatusRow({ label, node }) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2">
      <span className="text-slate-400">{label}</span>
      {node}
    </div>
  );
}

function Stat({ label, value, icon: Icon, accent }) {
  return (
    <div className="rounded-lg bg-white/5 p-2.5">
      <Icon size={15} className={`mx-auto ${accent}`} />
      <p className="mt-1 text-lg font-bold text-white">{value}</p>
      <p className="text-[11px] text-slate-400">{label}</p>
    </div>
  );
}
