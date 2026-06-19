import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileBarChart2,
  User,
  AlertTriangle,
  Bot,
  Camera,
  Eye,
  RefreshCcw,
  Loader2,
  FileText,
  Download,
  Search,
  ShieldAlert,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { PageHeader, Card, EmptyState } from '../components/ui/Misc.jsx';
import { RiskBadge } from '../components/ui/Badge.jsx';
import { useRealtime } from '../context/RealtimeContext.jsx';
import { dataApi } from '../services/api.js';
import { downloadCsv } from '../services/api.js';
import { assetUrl } from '../lib/assets.js';
import { fmtDateTime, fmtDuration, prettyLabel } from '../lib/format.js';

export default function ReportsPage() {
  const { students, sessions, reports: savedReports, refreshSessions } = useRealtime();
  const [selected, setSelected] = useState(null);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [q, setQ] = useState('');
  const [riskFilter, setRiskFilter] = useState('');

  const filteredSaved = savedReports.filter((r) => {
    if (riskFilter && r.riskLevel !== riskFilter) return false;
    if (!q) return true;
    const term = q.toLowerCase();
    return (
      r.studentName?.toLowerCase().includes(term) ||
      r.studentId?.toLowerCase().includes(term)
    );
  });

  async function loadReport(student) {
    setSelected(student.studentId);
    setLoading(true);
    setReport(null);
    try {
      setReport(await dataApi.report(student.studentId));
    } catch {
      setReport(null);
    } finally {
      setLoading(false);
    }
  }

  async function generatePdf() {
    if (!report) return;
    setGenerating(true);
    try {
      const doc = await dataApi.generateReport(report.student.studentId);
      window.open(assetUrl(doc.filePath), '_blank');
      refreshSessions();
    } catch {
      /* ignore */
    } finally {
      setGenerating(false);
    }
  }

  async function downloadSaved(r) {
    try {
      const { url } = await dataApi.downloadReport(r._id);
      window.open(assetUrl(url), '_blank');
    } catch {
      window.open(assetUrl(r.filePath), '_blank');
    }
  }

  return (
    <div>
      <PageHeader
        title="Examination Reports"
        subtitle="Session summaries, PDF exports, and integrity scoring"
        icon={FileBarChart2}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => downloadCsv('/export/reports.csv', 'reports.csv')} className="btn-ghost px-3 py-2 text-sm">
              <Download size={14} /> Reports CSV
            </button>
            <button onClick={() => downloadCsv('/export/sessions.csv', 'sessions.csv')} className="btn-ghost px-3 py-2 text-sm">
              <Download size={14} /> Sessions CSV
            </button>
            <button onClick={() => downloadCsv('/export/violations.csv', 'violations.csv')} className="btn-ghost px-3 py-2 text-sm">
              <Download size={14} /> Violations CSV
            </button>
            <button onClick={() => downloadCsv('/export/warnings.csv', 'warnings.csv')} className="btn-ghost px-3 py-2 text-sm">
              <Download size={14} /> Warnings CSV
            </button>
          </div>
        }
      />

      <Card className="mb-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="font-semibold text-white">Monitoring Sessions ({sessions.length})</h3>
          <button onClick={refreshSessions} className="btn-ghost px-3 py-2 text-sm">
            <RefreshCcw size={14} /> Refresh
          </button>
        </div>
        {sessions.length === 0 ? (
          <EmptyState title="No sessions yet" subtitle="Sessions start when students are approved." icon={Clock} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-2 font-medium">Student</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 font-medium">Risk</th>
                  <th className="px-4 py-2 font-medium">Warnings</th>
                  <th className="px-4 py-2 font-medium">Violations</th>
                  <th className="px-4 py-2 font-medium">Duration</th>
                  <th className="px-4 py-2 font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {sessions.slice(0, 20).map((s) => (
                  <tr key={s._id} className="transition hover:bg-white/5">
                    <td className="px-4 py-2.5">
                      <p className="font-medium text-white">{s.studentName}</p>
                      <p className="font-mono text-xs text-slate-400">{s.studentId}</p>
                    </td>
                    <td className="px-4 py-2.5 text-slate-300">{prettyLabel(s.status)}</td>
                    <td className="px-4 py-2.5">
                      <RiskBadge level={s.riskLevel || 'SAFE'} score={s.riskScore} />
                    </td>
                    <td className="px-4 py-2.5 text-slate-300">{s.warnings ?? s.warningEvents ?? 0}</td>
                    <td className="px-4 py-2.5 text-slate-300">{s.violations ?? 0}</td>
                    <td className="px-4 py-2.5 text-slate-300">{fmtDuration(s.duration ?? s.durationSeconds)}</td>
                    <td className="px-4 py-2.5">
                      <Link to={`/sessions/${s._id}`} className="btn-ghost inline-flex items-center gap-1 px-2.5 py-1 text-xs">
                        <ExternalLink size={13} /> View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="mb-6">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h3 className="flex-1 font-semibold text-white">Generated PDF Reports ({filteredSaved.length})</h3>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={15} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="input w-44 py-2 pl-9" />
          </div>
          <select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)} className="input w-36 py-2">
            <option value="">All risk</option>
            <option value="SAFE">Safe</option>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
          </select>
        </div>
        {filteredSaved.length === 0 ? (
          <EmptyState title="No generated reports" subtitle="Generate a report from a student below." icon={ShieldAlert} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-2 font-medium">Student</th>
                  <th className="px-4 py-2 font-medium">Risk</th>
                  <th className="px-4 py-2 font-medium">Violations</th>
                  <th className="px-4 py-2 font-medium">Generated</th>
                  <th className="px-4 py-2 font-medium">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredSaved.map((r) => (
                  <tr key={r._id} className="transition hover:bg-white/5">
                    <td className="px-4 py-2.5">
                      <p className="font-medium text-white">{r.studentName}</p>
                      <p className="font-mono text-xs text-slate-400">{r.studentId}</p>
                    </td>
                    <td className="px-4 py-2.5"><RiskBadge level={r.riskLevel} score={r.riskScore} /></td>
                    <td className="px-4 py-2.5 text-slate-300">{r.violationCount ?? 0}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-slate-400">{fmtDateTime(r.generatedAt)}</td>
                    <td className="px-4 py-2.5">
                      <button onClick={() => downloadSaved(r)} className="btn-ghost px-2.5 py-1 text-xs">
                        <Download size={13} /> Download
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <h3 className="mb-3 font-semibold text-white">Generate Report</h3>
          {students.length === 0 ? (
            <EmptyState title="No students yet" icon={User} />
          ) : (
            <ul className="space-y-2">
              {students.map((s) => (
                <li key={s._id}>
                  <button
                    onClick={() => loadReport(s)}
                    className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                      selected === s.studentId
                        ? 'border-brand-500/40 bg-brand-600/15'
                        : 'border-white/10 bg-white/5 hover:bg-white/10'
                    }`}
                  >
                    <div className="grid h-9 w-9 place-items-center rounded-lg bg-brand-600/20 text-sm font-bold text-brand-200">
                      {s.name?.charAt(0)?.toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white">{s.name}</p>
                      <p className="font-mono text-xs text-slate-400">{s.studentId}</p>
                    </div>
                    <Eye size={15} className="text-slate-500" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="lg:col-span-2">
          {loading ? (
            <Card>
              <div className="flex items-center justify-center gap-2 py-20 text-slate-400">
                <Loader2 className="animate-spin" size={18} /> Loading report…
              </div>
            </Card>
          ) : !report ? (
            <Card>
              <EmptyState title="Select a student" subtitle="Preview and generate a PDF examination report." icon={FileBarChart2} />
            </Card>
          ) : (
            <ReportPreview report={report} generating={generating} onPdf={generatePdf} />
          )}
        </div>
      </div>
    </div>
  );
}

function ReportPreview({ report, generating, onPdf }) {
  const { student, session, activity, warnings, violations, screenshots, timeline, risk } = report;

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-white">{student.name}</h3>
            <p className="text-sm text-slate-400">{student.email}</p>
            {risk && <div className="mt-2"><RiskBadge level={risk.level} score={risk.score} /></div>}
          </div>
          <button onClick={onPdf} disabled={generating} className="btn-primary px-3 py-2 text-xs">
            {generating ? <Loader2 className="animate-spin" size={14} /> : <FileText size={14} />}
            {generating ? 'Generating…' : 'Generate PDF'}
          </button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Info label="Login" value={fmtDateTime(student.loginTime)} />
          <Info label="Logout" value={fmtDateTime(student.logoutTime)} />
          <Info label="Duration" value={fmtDuration(session?.durationSeconds || 0)} />
          <Info label="Violations" value={violations?.length ?? activity.violationEvents ?? 0} />
        </div>
      </Card>

      {screenshots?.length > 0 && (
        <Card>
          <h4 className="mb-3 flex items-center gap-2 font-semibold text-white">
            <Camera size={16} /> Screenshots ({screenshots.length})
          </h4>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {screenshots.slice(0, 10).map((s) => (
              <a key={s.id} href={assetUrl(s.url)} target="_blank" rel="noreferrer" className="overflow-hidden rounded-lg border border-white/10">
                <img src={assetUrl(s.url)} alt={s.eventType} className="aspect-video w-full object-cover" />
              </a>
            ))}
          </div>
        </Card>
      )}

      <Card>
        <h4 className="mb-3 font-semibold text-white">Timeline ({timeline?.length ?? 0})</h4>
        {(!timeline || timeline.length === 0) ? (
          <p className="text-sm text-slate-500">No timeline entries.</p>
        ) : (
          <ol className="relative space-y-3 border-l border-white/10 pl-5">
            {timeline.slice(0, 12).map((t) => (
              <li key={t._id} className="relative">
                <span className="absolute -left-[23px] top-1 h-3 w-3 rounded-full border-2 border-ink-900 bg-brand-400" />
                <div className="flex justify-between gap-3">
                  <span className="text-sm text-slate-200">{t.event}</span>
                  <span className="shrink-0 font-mono text-xs text-slate-500">{fmtDateTime(t.timestamp)}</span>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <Card>
        <h4 className="mb-3 font-semibold text-white">Summary</h4>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Metric icon={AlertTriangle} label="Warnings" value={warnings?.length ?? 0} />
          <Metric icon={ShieldAlert} label="Violations" value={violations?.length ?? 0} />
          <Metric icon={Bot} label="AI Flags" value={report.aiViolations?.length ?? 0} />
          <Metric icon={Camera} label="Screenshots" value={screenshots?.length ?? 0} />
        </div>
      </Card>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div className="rounded-xl bg-white/5 p-3">
      <p className="text-[11px] uppercase tracking-wider text-slate-500">{label}</p>
      <p className="mt-0.5 truncate text-sm text-slate-200">{value}</p>
    </div>
  );
}

function Metric({ icon: Icon, label, value }) {
  return (
    <div className="rounded-xl bg-white/5 p-3 text-center">
      <Icon size={18} className="mx-auto text-brand-300" />
      <p className="mt-1 text-xl font-bold text-white">{value}</p>
      <p className="text-xs text-slate-400">{label}</p>
    </div>
  );
}
