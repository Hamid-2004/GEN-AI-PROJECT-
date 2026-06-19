import { useState } from 'react';
import { UserPlus, Check, X, Mail, Monitor, Globe, Clock, Hash, Cpu } from 'lucide-react';
import { PageHeader, Card, EmptyState } from '../components/ui/Misc.jsx';
import { useRealtime } from '../context/RealtimeContext.jsx';
import { fmtTime, fmtAgo } from '../lib/format.js';

export default function StudentRequests() {
  const { requests, approve, reject } = useRealtime();
  const [busy, setBusy] = useState(null);

  async function handleApprove(student) {
    setBusy(student._id);
    await approve(student);
    setBusy(null);
  }

  async function handleReject(student) {
    setBusy(student._id);
    await reject(student, 'Rejected by administrator');
    setBusy(null);
  }

  return (
    <div>
      <PageHeader
        title="Student Requests"
        subtitle={`${requests.length} pending connection request${requests.length === 1 ? '' : 's'}`}
        icon={UserPlus}
      />

      {requests.length === 0 ? (
        <Card>
          <EmptyState
            title="No pending requests"
            subtitle="Incoming student connection requests will appear here instantly."
            icon={UserPlus}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {requests.map((s) => (
            <Card key={s._id} className="flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <div className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 text-lg font-bold text-white">
                  {s.name?.charAt(0)?.toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-white">{s.name}</p>
                  <span className="badge bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    Pending Approval
                  </span>
                </div>
              </div>

              <div className="space-y-2 text-sm">
                <Detail icon={Mail} label="Email" value={s.email} />
                <Detail icon={Hash} label="Student ID" value={s.studentId} />
                <Detail icon={Monitor} label="Device" value={s.deviceName} />
                <Detail icon={Cpu} label="OS" value={s.os || 'Unknown OS'} />
                <Detail icon={Globe} label="IP Address" value={s.ipAddress} mono />
                <Detail
                  icon={Clock}
                  label="Connected"
                  value={`${fmtTime(s.connectionTime)} (${fmtAgo(s.connectionTime)})`}
                />
              </div>

              <div className="mt-auto flex gap-2">
                <button onClick={() => handleApprove(s)} disabled={busy === s._id} className="btn-success flex-1">
                  <Check size={16} /> Approve
                </button>
                <button onClick={() => handleReject(s)} disabled={busy === s._id} className="btn-danger flex-1">
                  <X size={16} /> Reject
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function Detail({ icon: Icon, label, value, mono }) {
  return (
    <div className="flex items-center gap-2">
      <Icon size={15} className="shrink-0 text-slate-500" />
      <span className="w-20 shrink-0 text-xs text-slate-500">{label}</span>
      <span className={`truncate text-slate-200 ${mono ? 'font-mono text-xs' : ''}`}>{value}</span>
    </div>
  );
}
