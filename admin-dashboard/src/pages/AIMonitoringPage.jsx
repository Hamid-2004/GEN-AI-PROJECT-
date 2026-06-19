import { useEffect, useMemo, useState } from 'react';
import { Brain, RefreshCcw, Eye } from 'lucide-react';
import { PageHeader, Card, EmptyState } from '../components/ui/Misc.jsx';
import { AiRiskBadge } from '../components/ui/Badge.jsx';
import { useRealtime } from '../context/RealtimeContext.jsx';
import { assetUrl } from '../lib/assets.js';
import { fmtDateTime, fmtAgo, prettyLabel } from '../lib/format.js';

const CATEGORY_OPTIONS = [
  { value: 'all', label: 'All Categories' },
  { value: 'HEAD_POSE', label: 'Head Pose' },
  { value: 'GAZE', label: 'Gaze' },
  { value: 'PHONE', label: 'Phone' },
  { value: 'PERSON', label: 'Person' },
];

const RISK_OPTIONS = [
  { value: 'all', label: 'All Risk Levels' },
  { value: 'SAFE', label: 'Safe' },
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
  { value: 'CRITICAL', label: 'Critical' },
];

export default function AIMonitoringPage() {
  const { students, aiDetections, aiBoard, aiRiskDistribution, refreshAiBoard } = useRealtime();
  const [preview, setPreview] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [riskFilter, setRiskFilter] = useState('all');

  useEffect(() => {
    refreshAiBoard();
  }, [refreshAiBoard]);

  const active = useMemo(() => {
    const approved = students.filter((s) => s.status === 'approved');
    const boardMap = new Map((aiBoard || []).map((b) => [b.studentId, b]));
    return approved.map((s) => {
      const b = boardMap.get(s.studentId) || {};
      return {
        ...s,
        aiRiskScore: b.aiRiskScore ?? s.aiRiskScore ?? 0,
        aiRiskLevel: b.aiRiskLevel ?? s.aiRiskLevel ?? 'SAFE',
        lastDetection: b.lastDetection ?? s.lastAiDetectionType ?? '—',
        lastAiDetectionAt: b.lastAiDetectionAt ?? s.lastAiDetectionAt,
        confidence: b.confidence ?? s.lastAiConfidence ?? 0,
      };
    });
  }, [students, aiBoard]);

  const filteredEvents = useMemo(() => {
    return aiDetections.filter((e) => {
      if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
      if (riskFilter !== 'all' && e.riskLevel !== riskFilter) return false;
      if (e.detectionType === 'SCREEN_FOCUS') return false;
      return true;
    });
  }, [aiDetections, categoryFilter, riskFilter]);

  const distribution = aiRiskDistribution || {};

  return (
    <div>
      <PageHeader
        title="AI Monitoring"
        subtitle="Head pose, gaze, phone, and person detection with risk scoring"
        icon={Brain}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button onClick={refreshAiBoard} className="btn-ghost px-3 py-2 text-sm">
          <RefreshCcw size={14} /> Refresh
        </button>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="input w-44 py-2"
        >
          {CATEGORY_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)} className="input w-44 py-2">
          {RISK_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {['SAFE', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((level) => (
          <Card key={level} className="px-4 py-3">
            <p className="text-xs uppercase tracking-wider text-slate-500">{level}</p>
            <p className="mt-1 text-2xl font-bold text-white">{distribution[level] ?? 0}</p>
          </Card>
        ))}
      </div>

      <Card className="mb-6 p-0">
        <div className="border-b border-white/10 px-5 py-3">
          <h3 className="font-semibold text-white">Live AI Risk Board ({active.length})</h3>
        </div>
        {active.length === 0 ? (
          <EmptyState title="No active students" subtitle="Approved students appear here during exams." icon={Brain} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3 font-medium">Student</th>
                  <th className="px-5 py-3 font-medium">Last AI Event</th>
                  <th className="px-5 py-3 font-medium">Confidence</th>
                  <th className="px-5 py-3 font-medium">Risk Score</th>
                  <th className="px-5 py-3 font-medium">Last Detection</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {active.map((s) => (
                  <tr key={s._id} className="transition hover:bg-white/5">
                    <td className="px-5 py-3">
                      <p className="font-medium text-white">{s.name}</p>
                      <p className="font-mono text-xs text-slate-400">{s.studentId}</p>
                    </td>
                    <td className="px-5 py-3 text-slate-200">{prettyLabel(s.lastDetection)}</td>
                    <td className="px-5 py-3">
                      <ConfidenceBar score={s.confidence} />
                    </td>
                    <td className="px-5 py-3">
                      <AiRiskBadge level={s.aiRiskLevel} score={s.aiRiskScore} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-slate-400">
                      {fmtAgo(s.lastAiDetectionAt)}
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
          <h3 className="font-semibold text-white">AI Event Log ({filteredEvents.length})</h3>
        </div>
        {filteredEvents.length === 0 ? (
          <EmptyState
            title="No AI events yet"
            subtitle="Detections stream here in real time from student webcams."
            icon={Brain}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3 font-medium">Student</th>
                  <th className="px-5 py-3 font-medium">AI Event</th>
                  <th className="px-5 py-3 font-medium">Category</th>
                  <th className="px-5 py-3 font-medium">Confidence</th>
                  <th className="px-5 py-3 font-medium">Risk</th>
                  <th className="px-5 py-3 font-medium">Time</th>
                  <th className="px-5 py-3 font-medium">Evidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredEvents.map((e) => (
                  <tr key={e._id || `${e.studentId}-${e.timestamp}`} className="transition hover:bg-white/5">
                    <td className="px-5 py-3">
                      <p className="font-medium text-white">{e.studentName}</p>
                      <p className="font-mono text-xs text-slate-400">{e.studentId}</p>
                    </td>
                    <td className="px-5 py-3 text-slate-200">{prettyLabel(e.detectionType)}</td>
                    <td className="px-5 py-3 text-slate-400">{prettyLabel(e.category)}</td>
                    <td className="px-5 py-3">
                      <ConfidenceBar score={e.confidence} />
                    </td>
                    <td className="px-5 py-3">
                      <AiRiskBadge level={e.riskLevel} score={e.riskScore} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-slate-400">
                      {fmtDateTime(e.timestamp)}
                    </td>
                    <td className="px-5 py-3">
                      {e.evidence ? (
                        <button
                          onClick={() => setPreview(assetUrl(e.evidence))}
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
          <img src={preview} alt="AI evidence" className="max-h-[90vh] max-w-full rounded-xl" />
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
