import { Loader2, Inbox } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fmtDuration } from '../../lib/format.js';

export function PageHeader({ title, subtitle, icon: Icon, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        {Icon && (
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-600/20 text-brand-300 border border-brand-500/30">
            <Icon size={22} />
          </div>
        )}
        <div>
          <h1 className="text-xl font-bold text-white">{title}</h1>
          {subtitle && <p className="text-sm text-slate-400">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-slate-400">
      <Loader2 className="animate-spin" size={18} />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function EmptyState({ title = 'Nothing here yet', subtitle, icon: Icon = Inbox }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-white/5 text-slate-500">
        <Icon size={26} />
      </div>
      <div>
        <p className="font-semibold text-slate-300">{title}</p>
        {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
      </div>
    </div>
  );
}

export function Card({ children, className = '' }) {
  return <div className={`glass-card p-5 animate-fade-in ${className}`}>{children}</div>;
}

/**
 * Shows a live-ticking exam duration. While the exam is in progress it counts
 * up from `start`; once ended it shows the fixed duration between start/end.
 */
export function LiveDuration({ start, end, running = true }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!running || end) return undefined;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [running, end]);

  if (!start) return <span className="font-mono text-slate-500">—</span>;
  const from = new Date(start).getTime();
  const to = end ? new Date(end).getTime() : Date.now();
  const seconds = Math.max(0, Math.floor((to - from) / 1000));
  return (
    <span className={`font-mono ${running && !end ? 'text-emerald-300' : 'text-slate-300'}`}>
      {fmtDuration(seconds)}
    </span>
  );
}
