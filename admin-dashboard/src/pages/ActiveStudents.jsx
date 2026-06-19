import { Users, Circle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageHeader, Card, EmptyState, LiveDuration } from '../components/ui/Misc.jsx';
import { StatusBadge } from '../components/ui/Badge.jsx';
import { useRealtime } from '../context/RealtimeContext.jsx';
import { fmtAgo, prettyLabel } from '../lib/format.js';

export default function ActiveStudents() {
  const { activeStudents } = useRealtime();
  const navigate = useNavigate();

  return (
    <div>
      <PageHeader
        title="Active Students"
        subtitle={`${activeStudents.length} approved student${activeStudents.length === 1 ? '' : 's'} in session`}
        icon={Users}
      />

      <Card className="p-0">
        {activeStudents.length === 0 ? (
          <EmptyState title="No active students" subtitle="Approved students will be listed here." icon={Users} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3 font-medium">Student</th>
                  <th className="px-5 py-3 font-medium">Student ID</th>
                  <th className="px-5 py-3 font-medium">IP / OS</th>
                  <th className="px-5 py-3 font-medium">Exam</th>
                  <th className="px-5 py-3 font-medium">Duration</th>
                  <th className="px-5 py-3 font-medium">Last Activity</th>
                  <th className="px-5 py-3 font-medium">Monitoring</th>
                  <th className="px-5 py-3 font-medium">Recording</th>
                  <th className="px-5 py-3 font-medium">Warnings</th>
                  <th className="px-5 py-3 font-medium">Online</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {activeStudents.map((s) => (
                  <tr
                    key={s._id}
                    onClick={() => navigate(`/students/${s.studentId}`)}
                    className="cursor-pointer transition hover:bg-white/5"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="grid h-9 w-9 place-items-center rounded-lg bg-brand-600/20 text-sm font-bold text-brand-200">
                          {s.name?.charAt(0)?.toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-white">{s.name}</p>
                          <p className="text-xs text-slate-400">{s.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-300">{s.studentId}</td>
                    <td className="px-5 py-3">
                      <p className="font-mono text-xs text-slate-300">{s.ipAddress}</p>
                      <p className="text-xs text-slate-500">{s.os || 'Unknown OS'}</p>
                    </td>
                    <td className="px-5 py-3"><StatusBadge status={s.examStatus} /></td>
                    <td className="px-5 py-3 text-xs">
                      <LiveDuration start={s.examStartedAt || s.approvedAt} running={s.examStatus === 'in-progress'} />
                    </td>
                    <td className="px-5 py-3">
                      <p className="text-xs text-slate-300">{fmtAgo(s.lastActivity)}</p>
                      {s.lastActivityType && (
                        <p className="text-[11px] text-slate-500">{prettyLabel(s.lastActivityType)}</p>
                      )}
                    </td>
                    <td className="px-5 py-3"><StatusBadge status={s.monitoringStatus} /></td>
                    <td className="px-5 py-3"><StatusBadge status={s.recordingStatus} /></td>
                    <td className="px-5 py-3">
                      <span className={`font-semibold ${s.warningCount > 0 ? 'text-rose-300' : 'text-slate-300'}`}>
                        {s.warningCount || 0}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <span className="inline-flex items-center gap-1.5 text-xs">
                        <Circle
                          size={9}
                          className={s.online ? 'fill-emerald-400 text-emerald-400' : 'fill-slate-500 text-slate-500'}
                        />
                        {s.online ? 'Online' : 'Offline'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
