import { useMemo, useState } from 'react';
import { Eye, ShieldAlert, Filter } from 'lucide-react';
import { PageHeader, Card, EmptyState } from '../components/ui/Misc.jsx';
import { SeverityBadge, ProctorStateBadge } from '../components/ui/Badge.jsx';
import { useRealtime } from '../context/RealtimeContext.jsx';
import { fmtDateTime, prettyLabel } from '../lib/format.js';
import { assetUrl } from '../lib/assets.js';

const VIOLATION_TYPES = [
  'TAB_SWITCH',
  'FULLSCREEN_EXIT',
  'MULTIPLE_MONITOR',
  'FACE_NOT_DETECTED',
  'MULTIPLE_FACES',
  'SCREEN_BLOCKED',
  'SUSPICIOUS_ACTIVITY',
];

export default function ViolationsPage() {
  const { violations, students } = useRealtime();
  const [todayOnly, setTodayOnly] = useState(false);
  const [studentFilter, setStudentFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [preview, setPreview] = useState(null);

  const studentOptions = useMemo(() => {
    const map = new Map();
    violations.forEach((v) => map.set(v.studentId, v.studentName));
    students.forEach((s) => map.set(s.studentId, s.name));
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [violations, students]);

  const filtered = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    return violations.filter((v) => {
      if (todayOnly) {
        const ts = new Date(v.timestamp || v.createdAt);
        if (ts < start) return false;
      }
      if (studentFilter && v.studentId !== studentFilter) return false;
      if (typeFilter && v.type !== typeFilter) return false;
      return true;
    });
  }, [violations, todayOnly, studentFilter, typeFilter]);

  const studentState = (studentId) =>
    students.find((s) => s.studentId === studentId)?.proctorState || 'ONLINE';

  return (
    <div>
      <PageHeader
        title="Violations"
        subtitle="Real-time integrity violations with screenshot evidence"
        icon={ShieldAlert}
      />

      <Card className="mb-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Filter size={16} />
            <span className="font-medium">Filters</span>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={todayOnly}
              onChange={(e) => setTodayOnly(e.target.checked)}
              className="rounded border-white/20 bg-white/5"
            />
            Today
          </label>

          <select
            value={studentFilter}
            onChange={(e) => setStudentFilter(e.target.value)}
            className="input max-w-xs"
          >
            <option value="">All Students</option>
            {studentOptions.map(({ id, name }) => (
              <option key={id} value={id}>
                {name} ({id})
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="input max-w-xs"
          >
            <option value="">All Violation Types</option>
            {VIOLATION_TYPES.map((t) => (
              <option key={t} value={t}>
                {prettyLabel(t)}
              </option>
            ))}
          </select>
        </div>
      </Card>

      <Card className="p-0">
        {filtered.length === 0 ? (
          <EmptyState
            title="No violations recorded"
            subtitle="Integrity violations appear here in real time as students are monitored."
            icon={ShieldAlert}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3 font-medium">Student</th>
                  <th className="px-5 py-3 font-medium">Violation</th>
                  <th className="px-5 py-3 font-medium">Severity</th>
                  <th className="px-5 py-3 font-medium">Time</th>
                  <th className="px-5 py-3 font-medium">Evidence</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.map((v) => (
                  <tr key={v._id} className="transition hover:bg-white/5">
                    <td className="px-5 py-3">
                      <p className="font-medium text-white">{v.studentName || '—'}</p>
                      <p className="font-mono text-xs text-slate-400">{v.studentId}</p>
                    </td>
                    <td className="px-5 py-3">
                      <p className="text-slate-200">{prettyLabel(v.type)}</p>
                      <p className="max-w-xs truncate text-xs text-slate-500">{v.message}</p>
                    </td>
                    <td className="px-5 py-3">
                      <SeverityBadge severity={v.severity} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-slate-400">
                      {fmtDateTime(v.timestamp || v.createdAt)}
                    </td>
                    <td className="px-5 py-3">
                      {v.screenshot ? (
                        <button
                          onClick={() =>
                            setPreview({
                              src: assetUrl(v.screenshot),
                              studentName: v.studentName,
                              type: v.type,
                            })
                          }
                          className="btn-ghost inline-flex items-center gap-1.5 px-2.5 py-1 text-xs"
                        >
                          <Eye size={14} />
                          View
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <ProctorStateBadge state={studentState(v.studentId)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {preview && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 backdrop-blur"
          onClick={() => setPreview(null)}
        >
          <div
            className="w-full max-w-3xl overflow-hidden rounded-2xl border border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-ink-850 px-4 py-3">
              <p className="font-semibold text-white">
                {preview.studentName} · {prettyLabel(preview.type)}
              </p>
              <button onClick={() => setPreview(null)} className="btn-ghost px-3 py-1 text-sm">
                Close
              </button>
            </div>
            <img src={preview.src} alt="Evidence" className="w-full bg-black" />
          </div>
        </div>
      )}
    </div>
  );
}
