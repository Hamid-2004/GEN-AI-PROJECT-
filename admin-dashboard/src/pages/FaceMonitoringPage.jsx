import { useEffect, useMemo, useState } from 'react';
import { ScanFace, RefreshCcw, Eye } from 'lucide-react';
import { PageHeader, Card, EmptyState } from '../components/ui/Misc.jsx';
import { VerificationBadge } from '../components/ui/Badge.jsx';
import { useRealtime } from '../context/RealtimeContext.jsx';
import { dataApi } from '../services/api.js';
import { assetUrl } from '../lib/assets.js';
import { fmtDateTime, fmtAgo, prettyLabel } from '../lib/format.js';

const FACE_STATUS_STYLE = {
  PRESENT: 'text-emerald-300',
  MISSING: 'text-red-300',
  MULTIPLE: 'text-orange-300',
  UNKNOWN: 'text-slate-400',
};

export default function FaceMonitoringPage() {
  const { students, faceEvents, faceBoard, webcamFrames, refreshFaceBoard } = useRealtime();
  const [preview, setPreview] = useState(null);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    refreshFaceBoard();
  }, [refreshFaceBoard]);

  const active = useMemo(() => {
    const approved = students.filter((s) => s.status === 'approved');
    const boardMap = new Map((faceBoard || []).map((b) => [b.studentId, b]));
    return approved.map((s) => {
      const b = boardMap.get(s.studentId) || {};
      return {
        ...s,
        faceStatus: b.faceStatus || s.faceStatus || (s.facePresent ? 'PRESENT' : 'UNKNOWN'),
        faceCount: b.faceCount ?? s.lastFaceCount ?? 0,
        verificationStatus: b.verificationStatus || s.verificationStatus || 'PENDING',
        confidenceScore: b.confidenceScore ?? s.lastVerificationScore ?? 0,
        lastFaceCheckAt: b.lastFaceCheckAt || s.lastFaceCheckAt,
      };
    });
  }, [students, faceBoard]);

  const filteredEvents = useMemo(() => {
    if (filter === 'all') return faceEvents;
    return faceEvents.filter((e) => e.eventType === filter);
  }, [faceEvents, filter]);

  return (
    <div>
      <PageHeader
        title="Face Monitoring"
        subtitle="AI-assisted webcam supervision and identity verification"
        icon={ScanFace}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button onClick={refreshFaceBoard} className="btn-ghost px-3 py-2 text-sm">
          <RefreshCcw size={14} /> Refresh
        </button>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} className="input w-48 py-2">
          <option value="all">All Face Events</option>
          <option value="FACE_DETECTED">Face Detected</option>
          <option value="FACE_MISSING">Face Missing</option>
          <option value="MULTIPLE_FACES">Multiple Faces</option>
          <option value="IDENTITY_VERIFIED">Identity Verified</option>
        </select>
      </div>

      <Card className="mb-6 p-0">
        <div className="border-b border-white/10 px-5 py-3">
          <h3 className="font-semibold text-white">Live Face Status ({active.length})</h3>
        </div>
        {active.length === 0 ? (
          <EmptyState title="No active students" subtitle="Approved students appear here during exams." icon={ScanFace} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3 font-medium">Student</th>
                  <th className="px-5 py-3 font-medium">Webcam</th>
                  <th className="px-5 py-3 font-medium">Face Status</th>
                  <th className="px-5 py-3 font-medium">Face Count</th>
                  <th className="px-5 py-3 font-medium">Verification</th>
                  <th className="px-5 py-3 font-medium">Confidence</th>
                  <th className="px-5 py-3 font-medium">Last Check</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {active.map((s) => (
                  <tr key={s._id} className="transition hover:bg-white/5">
                    <td className="px-5 py-3">
                      <p className="font-medium text-white">{s.name}</p>
                      <p className="font-mono text-xs text-slate-400">{s.studentId}</p>
                    </td>
                    <td className="px-5 py-3">
                      {webcamFrames[s.studentId]?.image ? (
                        <img
                          key={webcamFrames[s.studentId].timestamp}
                          src={webcamFrames[s.studentId].image}
                          alt={`${s.name} webcam`}
                          className="h-12 w-16 rounded-lg object-cover ring-1 ring-white/10"
                        />
                      ) : (
                        <span className="text-xs text-slate-500">No feed</span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <span className={`font-semibold ${FACE_STATUS_STYLE[s.faceStatus] || FACE_STATUS_STYLE.UNKNOWN}`}>
                        {prettyLabel(s.faceStatus)}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-slate-300">{s.faceCount}</td>
                    <td className="px-5 py-3">
                      <VerificationBadge status={s.verificationStatus} />
                    </td>
                    <td className="px-5 py-3">
                      <ConfidenceBar score={s.confidenceScore} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-slate-400">
                      {fmtAgo(s.lastFaceCheckAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="p-0">
        <div className="border-b border-white/10 px-5 py-3">
          <h3 className="font-semibold text-white">Face Event Log ({filteredEvents.length})</h3>
        </div>
        {filteredEvents.length === 0 ? (
          <EmptyState title="No face events yet" subtitle="Events stream here in real time from student webcams." icon={ScanFace} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3 font-medium">Student</th>
                  <th className="px-5 py-3 font-medium">Event</th>
                  <th className="px-5 py-3 font-medium">Confidence</th>
                  <th className="px-5 py-3 font-medium">Time</th>
                  <th className="px-5 py-3 font-medium">Evidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredEvents.map((e) => (
                  <tr key={e._id} className="transition hover:bg-white/5">
                    <td className="px-5 py-3">
                      <p className="font-medium text-white">{e.studentName}</p>
                      <p className="font-mono text-xs text-slate-400">{e.studentId}</p>
                    </td>
                    <td className="px-5 py-3 text-slate-200">{prettyLabel(e.eventType)}</td>
                    <td className="px-5 py-3">
                      <ConfidenceBar score={e.confidenceScore} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-slate-400">
                      {fmtDateTime(e.timestamp)}
                    </td>
                    <td className="px-5 py-3">
                      {e.screenshot ? (
                        <button
                          onClick={() => setPreview(assetUrl(e.screenshot))}
                          className="btn-ghost inline-flex items-center gap-1 px-2 py-1 text-xs"
                        >
                          <Eye size={14} /> View
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {preview && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4" onClick={() => setPreview(null)}>
          <img src={preview} alt="Face evidence" className="max-h-[90vh] max-w-full rounded-xl" />
        </div>
      )}
    </div>
  );
}

function ConfidenceBar({ score = 0 }) {
  const pct = Math.max(0, Math.min(100, Number(score) || 0));
  const color = pct >= 70 ? 'bg-emerald-500' : pct >= 40 ? 'bg-orange-500' : 'bg-red-500';
  return (
    <div className="flex min-w-[100px] items-center gap-2">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
        <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="font-mono text-xs text-slate-400">{pct}%</span>
    </div>
  );
}
