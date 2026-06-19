import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Clock,
  AlertTriangle,
  ShieldAlert,
  Camera,
  FileText,
  Loader2,
  Download,
  ArrowLeft,
  Bot,
} from 'lucide-react';
import { PageHeader, Card, EmptyState } from '../components/ui/Misc.jsx';
import { RiskBadge, SeverityBadge } from '../components/ui/Badge.jsx';
import { dataApi } from '../services/api.js';
import { assetUrl } from '../lib/assets.js';
import { fmtDateTime, fmtDuration, prettyLabel } from '../lib/format.js';

export default function SessionDetailsPage() {
  const { id } = useParams();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const data = await dataApi.session(id);
        if (!cancelled) setDetail(data);
      } catch {
        if (!cancelled) setDetail(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  async function generatePdf() {
    if (!detail?.student?.studentId) return;
    setGenerating(true);
    try {
      const doc = await dataApi.generateReport(detail.student.studentId);
      window.open(assetUrl(doc.filePath), '_blank');
    } catch {
      /* ignore */
    } finally {
      setGenerating(false);
    }
  }

  if (loading) {
    return (
      <Card>
        <div className="flex items-center justify-center gap-2 py-24 text-slate-400">
          <Loader2 className="animate-spin" size={18} /> Loading session…
        </div>
      </Card>
    );
  }

  if (!detail) {
    return (
      <Card>
        <EmptyState title="Session not found" subtitle="This session may have been removed." icon={Clock} />
      </Card>
    );
  }

  const { session, student, warnings, violations, screenshots, timeline, risk } = detail;

  return (
    <div>
      <div className="mb-4">
        <Link to="/reports" className="inline-flex items-center gap-1.5 text-sm text-brand-300 hover:text-brand-200">
          <ArrowLeft size={15} /> Back to Reports
        </Link>
      </div>

      <PageHeader
        title={`Session · ${session.studentName}`}
        subtitle={`${session.studentId} · ${prettyLabel(session.status)}`}
        icon={Clock}
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Login Time" value={fmtDateTime(session.loginTime || session.startedAt)} />
        <Stat label="Logout Time" value={fmtDateTime(session.logoutTime || session.endedAt)} />
        <Stat label="Duration" value={fmtDuration(session.duration ?? session.durationSeconds)} />
        <Stat label="Risk Level" value={<RiskBadge level={risk?.level || session.riskLevel || 'SAFE'} score={risk?.score ?? session.riskScore} />} />
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        <button onClick={generatePdf} disabled={generating} className="btn-primary px-4 py-2 text-sm">
          {generating ? <Loader2 className="animate-spin" size={15} /> : <FileText size={15} />}
          {generating ? 'Generating PDF…' : 'Generate PDF Report'}
        </button>
        {session.recordingPath && (
          <a href={assetUrl(session.recordingPath)} target="_blank" rel="noreferrer" className="btn-ghost px-4 py-2 text-sm">
            <Download size={15} /> Recording
          </a>
        )}
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <MiniStat icon={AlertTriangle} label="Warnings" value={session.warnings ?? warnings.length} />
        <MiniStat icon={ShieldAlert} label="Violations" value={session.violations ?? violations.length} />
        <MiniStat icon={Camera} label="Screenshots" value={session.screenshots ?? screenshots.length} />
        <MiniStat icon={Bot} label="Status" value={prettyLabel(session.status)} />
      </div>

      {violations.length > 0 && (
        <Card className="mb-6 p-0">
          <h3 className="border-b border-white/10 px-5 py-3 font-semibold text-white">Violations</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase text-slate-400">
                  <th className="px-5 py-2">Type</th>
                  <th className="px-5 py-2">Severity</th>
                  <th className="px-5 py-2">Time</th>
                  <th className="px-5 py-2">Evidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {violations.map((v) => (
                  <tr key={v._id}>
                    <td className="px-5 py-2.5 text-slate-200">{prettyLabel(v.type)}</td>
                    <td className="px-5 py-2.5"><SeverityBadge severity={v.severity} /></td>
                    <td className="px-5 py-2.5 font-mono text-xs text-slate-400">{fmtDateTime(v.timestamp)}</td>
                    <td className="px-5 py-2.5">
                      {v.screenshot ? (
                        <button
                          onClick={() => setPreview(assetUrl(v.screenshot))}
                          className="btn-ghost px-2 py-1 text-xs"
                        >
                          View
                        </button>
                      ) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {screenshots.length > 0 && (
        <Card className="mb-6">
          <h3 className="mb-4 font-semibold text-white">Screenshot Evidence ({screenshots.length})</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {screenshots.map((s) => (
              <button
                key={s._id}
                onClick={() => setPreview(assetUrl(s.screenshotPath))}
                className="overflow-hidden rounded-lg border border-white/10 text-left"
              >
                <img src={assetUrl(s.screenshotPath)} alt={s.eventType} className="aspect-video w-full object-cover" />
                <p className="truncate px-2 py-1 font-mono text-[10px] text-slate-500">{prettyLabel(s.eventType)}</p>
              </button>
            ))}
          </div>
        </Card>
      )}

      <Card>
        <h3 className="mb-4 font-semibold text-white">Session Timeline</h3>
        {timeline.length === 0 ? (
          <EmptyState title="No timeline events" icon={Clock} />
        ) : (
          <ol className="relative space-y-4 border-l border-white/10 pl-6">
            {timeline.map((t) => (
              <li key={t._id} className="relative">
                <span className="absolute -left-[29px] top-1 h-3 w-3 rounded-full border-2 border-ink-900 bg-brand-400" />
                <p className="text-sm font-medium text-white">{t.event}</p>
                <p className="text-xs text-slate-500">
                  {prettyLabel(t.category)} · {fmtDateTime(t.timestamp)}
                </p>
              </li>
            ))}
          </ol>
        )}
      </Card>

      {preview && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4" onClick={() => setPreview(null)}>
          <img src={preview} alt="Evidence" className="max-h-[90vh] max-w-full rounded-xl" />
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <Card className="p-4">
      <p className="text-[11px] uppercase tracking-wider text-slate-500">{label}</p>
      <div className="mt-1 text-sm text-white">{value}</div>
    </Card>
  );
}

function MiniStat({ icon: Icon, label, value }) {
  return (
    <Card className="flex items-center gap-3 p-4">
      <Icon size={20} className="text-brand-300" />
      <div>
        <p className="text-xl font-bold text-white">{value}</p>
        <p className="text-xs text-slate-400">{label}</p>
      </div>
    </Card>
  );
}
