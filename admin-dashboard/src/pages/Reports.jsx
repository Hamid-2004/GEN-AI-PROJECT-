import { useEffect, useState, useCallback } from 'react';
import {
  FileBarChart2,
  User,
  Globe,
  AlertTriangle,
  Bot,
  Video,
  Camera,
  Eye,
  RefreshCcw,
  Loader2,
  FileDown,
  FileText,
  Download,
  Search,
  ShieldAlert,
  Sheet,
} from 'lucide-react';
import { PageHeader, Card, EmptyState } from '../components/ui/Misc.jsx';
import { SeverityBadge, RiskBadge } from '../components/ui/Badge.jsx';
import { useRealtime } from '../context/RealtimeContext.jsx';
import { dataApi, downloadCsv } from '../services/api.js';
import { assetUrl } from '../lib/assets.js';
import { exportCsv, exportExcel } from '../lib/exporters.js';
import { fmtDateTime, fmtDuration, prettyLabel } from '../lib/format.js';

const REPORT_COLUMNS = [
  { key: 'studentName', label: 'Student' },
  { key: 'studentId', label: 'Student ID' },
  { key: 'riskScore', label: 'Risk Score' },
  { key: 'riskLevel', label: 'Risk Level' },
  { key: 'warningCount', label: 'Warnings' },
  { key: 'aiViolationCount', label: 'AI Violations' },
  { key: 'tabSwitches', label: 'Tab Switches' },
  { key: 'examDurationSeconds', label: 'Duration (s)' },
  { key: 'generatedAt', label: 'Generated' },
];

export default function Reports() {
  const { students } = useRealtime();
  const [selected, setSelected] = useState(null);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);

  const [saved, setSaved] = useState([]);
  const [q, setQ] = useState('');
  const [riskFilter, setRiskFilter] = useState('');

  const loadSaved = useCallback(async () => {
    try {
      setSaved(await dataApi.reports({ q: q || undefined, riskLevel: riskFilter || undefined }));
    } catch {
      setSaved([]);
    }
  }, [q, riskFilter]);

  useEffect(() => {
    loadSaved();
  }, [loadSaved]);

  async function downloadSaved(r) {
    try {
      const { url } = await dataApi.downloadReport(r._id);
      window.open(assetUrl(url), '_blank');
    } catch {
      window.open(assetUrl(r.filePath), '_blank');
    }
  }

  async function loadReport(student) {
    setSelected(student.studentId);
    setLoading(true);
    setReport(null);
    try {
      const data = await dataApi.report(student.studentId);
      setReport(data);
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
      await loadSaved();
    } catch {
      /* ignore */
    } finally {
      setGenerating(false);
    }
  }

  function exportJson() {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `report-${report.student.studentId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <PageHeader title="Examination Reports" subtitle="Per-student integrity and activity reports" icon={FileBarChart2} />

      <Card className="mb-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="font-semibold text-white">Generated Reports ({saved.length})</h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={15} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search reports…" className="input w-44 py-2 pl-9" />
            </div>
            <select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)} className="input w-36 py-2">
              <option value="">All risk</option>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
            </select>
            <button onClick={() => downloadCsv('/export/reports.csv', 'reports.csv')} className="btn-ghost px-3 py-2 text-sm">
              <Download size={15} /> Server CSV
            </button>
            <button onClick={() => exportCsv('reports.csv', REPORT_COLUMNS, saved)} className="btn-ghost px-3 py-2 text-sm">
              <FileDown size={15} /> CSV
            </button>
            <button onClick={() => exportExcel('reports.xls', REPORT_COLUMNS, saved)} className="btn-ghost px-3 py-2 text-sm">
              <Sheet size={15} /> Excel
            </button>
          </div>
        </div>
        {saved.length === 0 ? (
          <EmptyState title="No generated reports" subtitle="Generate a report below to populate this list." icon={ShieldAlert} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-2 font-medium">Student</th>
                  <th className="px-4 py-2 font-medium">Risk</th>
                  <th className="px-4 py-2 font-medium">Warnings</th>
                  <th className="px-4 py-2 font-medium">AI</th>
                  <th className="px-4 py-2 font-medium">Duration</th>
                  <th className="px-4 py-2 font-medium">Generated</th>
                  <th className="px-4 py-2 font-medium">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {saved.map((r) => (
                  <tr key={r._id} className="transition hover:bg-white/5">
                    <td className="px-4 py-2.5">
                      <p className="font-medium text-white">{r.studentName}</p>
                      <p className="font-mono text-xs text-slate-400">{r.studentId}</p>
                    </td>
                    <td className="px-4 py-2.5"><RiskBadge level={r.riskLevel} score={r.riskScore} /></td>
                    <td className="px-4 py-2.5 text-slate-300">{r.warningCount}</td>
                    <td className="px-4 py-2.5 text-slate-300">{r.aiViolationCount}</td>
                    <td className="px-4 py-2.5 text-slate-300">{fmtDuration(r.examDurationSeconds)}</td>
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
          <h3 className="mb-3 font-semibold text-white">Students</h3>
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
                <Loader2 className="animate-spin" size={18} /> Generating report…
              </div>
            </Card>
          ) : !report ? (
            <Card>
              <EmptyState
                title="Select a student"
                subtitle="Choose a student to generate their full examination report."
                icon={FileBarChart2}
              />
            </Card>
          ) : (
            <ReportView
              report={report}
              generating={generating}
              onRefresh={() => loadReport({ studentId: report.student.studentId })}
              onExport={exportJson}
              onPdf={generatePdf}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function ReportView({ report, generating, onRefresh, onExport, onPdf }) {
  const { student, activity, warnings, aiViolations, recordings, screenshots, timeline, session, risk } = report;
  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 text-lg font-bold text-white">
              {student.name?.charAt(0)?.toUpperCase()}
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">{student.name}</h3>
              <p className="text-sm text-slate-400">{student.email}</p>
              {risk && (
                <div className="mt-1">
                  <RiskBadge level={risk.level} score={risk.score} />
                </div>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={onRefresh} className="btn-ghost px-3 py-2 text-xs">
              <RefreshCcw size={14} /> Refresh
            </button>
            <button onClick={onExport} className="btn-ghost px-3 py-2 text-xs">
              <FileDown size={14} /> JSON
            </button>
            <button onClick={onPdf} disabled={generating} className="btn-primary px-3 py-2 text-xs">
              {generating ? <Loader2 className="animate-spin" size={14} /> : <FileText size={14} />}
              {generating ? 'Generating…' : 'Generate PDF'}
            </button>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Info label="Student ID" value={student.studentId} mono />
          <Info label="IP Address" value={student.ipAddress} mono />
          <Info label="Device" value={student.deviceName} />
          <Info label="Operating System" value={student.os} />
          <Info label="Login Time" value={fmtDateTime(student.loginTime)} />
          <Info label="Exam Duration" value={fmtDuration(session?.durationSeconds || 0)} />
          <Info label="Started" value={fmtDateTime(session?.startedAt)} />
          <Info label="Status" value={prettyLabel(session?.status || 'n/a')} />
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <Metric icon={Globe} label="Websites" value={activity.websitesVisited.length} accent="text-sky-300" />
        <Metric icon={RefreshCcw} label="Tab Switches" value={activity.tabSwitches} accent="text-amber-300" />
        <Metric icon={Eye} label="Focus Loss" value={activity.focusLossEvents} accent="text-orange-300" />
        <Metric icon={AlertTriangle} label="Warnings" value={activity.warningEvents} accent="text-rose-300" />
        <Metric icon={Bot} label="AI Violations" value={activity.aiViolations} accent="text-violet-300" />
        <Metric icon={Camera} label="Screenshots" value={screenshots.length} accent="text-sky-300" />
      </div>

      <Card>
        <h4 className="mb-3 font-semibold text-white">Websites Visited</h4>
        {activity.websitesVisited.length === 0 ? (
          <p className="text-sm text-slate-500">No browsing activity recorded.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {activity.websitesVisited.map((w, i) => (
              <span key={i} className="badge bg-white/5 text-slate-300 border border-white/10 font-mono">
                {w}
              </span>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <h4 className="mb-3 font-semibold text-white">Warnings ({warnings.length})</h4>
        {warnings.length === 0 ? (
          <p className="text-sm text-slate-500">No warnings raised.</p>
        ) : (
          <ul className="space-y-2">
            {warnings.map((w) => (
              <li key={w._id} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-sm">
                <span className="text-slate-200">
                  {prettyLabel(w.type)} {w.website ? `· ${w.website}` : ''}
                </span>
                <div className="flex items-center gap-3">
                  <SeverityBadge severity={w.severity} />
                  <span className="font-mono text-xs text-slate-500">{fmtDateTime(w.createdAt)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {screenshots.length > 0 && (
        <Card>
          <h4 className="mb-3 flex items-center gap-2 font-semibold text-white">
            <Camera size={16} /> Screenshot Summary ({screenshots.length})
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
        <h4 className="mb-3 flex items-center gap-2 font-semibold text-white">
          <Video size={16} /> Recordings ({recordings.length})
        </h4>
        {recordings.length === 0 ? (
          <p className="text-sm text-slate-500">No recordings available.</p>
        ) : (
          <ul className="space-y-2">
            {recordings.map((r) => (
              <li key={r.id} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-sm">
                <span className="truncate font-mono text-xs text-slate-300">{r.path || r.fileName || 'recording'}</span>
                <span className="text-xs text-slate-400">{fmtDuration(r.durationSeconds)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <h4 className="mb-3 font-semibold text-white">Activity Timeline</h4>
        {(!timeline || timeline.length === 0) ? (
          <p className="text-sm text-slate-500">No timeline entries recorded.</p>
        ) : (
          <ol className="relative space-y-3 border-l border-white/10 pl-5">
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
  );
}

function Info({ label, value, mono }) {
  return (
    <div className="rounded-xl bg-white/5 p-3">
      <p className="text-[11px] uppercase tracking-wider text-slate-500">{label}</p>
      <p className={`mt-0.5 truncate text-sm text-slate-200 ${mono ? 'font-mono' : ''}`}>{value}</p>
    </div>
  );
}

function Metric({ icon: Icon, label, value, accent }) {
  return (
    <Card className="p-4">
      <Icon size={18} className={accent} />
      <p className="mt-2 text-2xl font-extrabold text-white">{value}</p>
      <p className="text-xs text-slate-400">{label}</p>
    </Card>
  );
}
