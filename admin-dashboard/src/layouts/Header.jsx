import { Menu, LogOut, Wifi, WifiOff, Users } from 'lucide-react';
import { format } from 'date-fns';
import { useAuth } from '../context/AuthContext.jsx';
import { useRealtime } from '../context/RealtimeContext.jsx';
import useClock from '../hooks/useClock.js';

export default function Header({ onMenu }) {
  const { admin, logout } = useAuth();
  const { connected, stats } = useRealtime();
  const now = useClock();

  return (
    <header className="sticky top-0 z-20 flex items-center gap-4 border-b border-white/10 bg-ink-900/80 px-4 py-3 backdrop-blur-xl sm:px-6">
      <button onClick={onMenu} className="btn-ghost p-2 lg:hidden">
        <Menu size={18} />
      </button>

      <div className="hidden flex-col sm:flex">
        <h2 className="text-sm font-bold text-white">AI-Assisted Secure Online Proctoring</h2>
        <p className="text-[11px] text-slate-400">Examination Monitoring & Management Platform</p>
      </div>

      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <div className="hidden items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 md:flex">
          <Users size={15} className="text-brand-300" />
          <span className="text-xs font-semibold text-white">{stats.activeMonitoring ?? 0}</span>
          <span className="text-[11px] text-slate-400">active</span>
        </div>

        <div
          className={`hidden items-center gap-2 rounded-xl border px-3 py-2 sm:flex ${
            connected
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
          }`}
        >
          {connected ? <Wifi size={15} /> : <WifiOff size={15} />}
          <span className="text-xs font-semibold">{connected ? 'Server Online' : 'Disconnected'}</span>
        </div>

        <div className="hidden flex-col items-end leading-tight md:flex">
          <span className="font-mono text-sm font-bold text-white">{format(now, 'HH:mm:ss')}</span>
          <span className="text-[11px] text-slate-400">{format(now, 'EEE, dd MMM yyyy')}</span>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand-400 to-brand-600 text-sm font-bold text-white">
            {(admin?.name || 'A').charAt(0).toUpperCase()}
          </div>
          <div className="hidden flex-col leading-tight sm:flex">
            <span className="text-xs font-semibold text-white">{admin?.name || 'Administrator'}</span>
            <span className="text-[11px] text-slate-400">{admin?.email}</span>
          </div>
        </div>

        <button onClick={logout} className="btn-ghost p-2" title="Logout">
          <LogOut size={18} />
        </button>
      </div>
    </header>
  );
}
