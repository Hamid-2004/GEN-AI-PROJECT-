import { useEffect, useMemo, useState } from 'react';
import { Video, RefreshCcw, Clock, HardDrive, FolderOpen, Search } from 'lucide-react';
import { PageHeader, Card, EmptyState, Spinner } from '../components/ui/Misc.jsx';
import { StatusBadge } from '../components/ui/Badge.jsx';
import { dataApi } from '../services/api.js';
import { fmtDateTime, fmtDuration } from '../lib/format.js';

export default function Recordings() {
  const [all, setAll] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('ALL');

  async function load() {
    setLoading(true);
    try {
      const data = await dataApi.recordings();
      setAll(data);
    } catch {
      setAll([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const recordings = useMemo(
    () =>
      all.filter((r) => {
        const matchStatus = status === 'ALL' || r.status === status;
        const matchQuery =
          !query ||
          r.studentName?.toLowerCase().includes(query.toLowerCase()) ||
          r.studentId?.toLowerCase().includes(query.toLowerCase());
        return matchStatus && matchQuery;
      }),
    [all, query, status]
  );

  return (
    <div>
      <PageHeader
        title="Recording Center"
        subtitle="Screen recordings captured during examinations"
        icon={Video}
        actions={
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={15} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search student…" className="input w-44 py-2 pl-9" />
            </div>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="input w-36 py-2">
              <option value="ALL">All status</option>
              <option value="recording">Recording</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
            </select>
            <button onClick={load} className="btn-ghost px-3 py-2 text-sm">
              <RefreshCcw size={15} /> Refresh
            </button>
          </div>
        }
      />

      {loading ? (
        <Card>
          <Spinner label="Loading recordings…" />
        </Card>
      ) : recordings.length === 0 ? (
        <Card>
          <EmptyState
            title="No recordings yet"
            subtitle="Recordings appear here once students begin/complete their exams."
            icon={Video}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {recordings.map((r) => (
            <Card key={r._id} className="flex flex-col gap-3">
              <div className="flex aspect-video items-center justify-center rounded-xl bg-ink-800 text-slate-600">
                <Video size={34} />
              </div>
              <div className="flex items-center justify-between">
                <p className="font-semibold text-white">{r.studentName}</p>
                <StatusBadge status={r.status} />
              </div>
              <p className="font-mono text-xs text-slate-400">{r.studentId}</p>
              <div className="space-y-1.5 text-xs text-slate-400">
                <div className="flex items-center gap-2">
                  <Clock size={13} /> Duration: {fmtDuration(r.durationSeconds)}
                </div>
                <div className="flex items-center gap-2">
                  <HardDrive size={13} /> {fmtDateTime(r.startedAt)}
                </div>
                <div className="flex items-center gap-2">
                  <FolderOpen size={13} />
                  <span className="truncate font-mono">{r.filePath || r.path || r.recordingName || 'N/A'}</span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
