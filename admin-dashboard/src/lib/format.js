import { format, formatDistanceToNow } from 'date-fns';

export function fmtTime(date) {
  if (!date) return '—';
  try {
    return format(new Date(date), 'HH:mm:ss');
  } catch {
    return '—';
  }
}

export function fmtDateTime(date) {
  if (!date) return '—';
  try {
    return format(new Date(date), 'dd MMM yyyy, HH:mm:ss');
  } catch {
    return '—';
  }
}

export function fmtAgo(date) {
  if (!date) return '—';
  try {
    return formatDistanceToNow(new Date(date), { addSuffix: true });
  } catch {
    return '—';
  }
}

export function fmtDuration(seconds = 0) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m ${sec}s`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

export const severityStyle = {
  LOW: 'bg-yellow-500/15 text-yellow-300 border border-yellow-500/30',
  MEDIUM: 'bg-orange-500/15 text-orange-300 border border-orange-500/30',
  HIGH: 'bg-red-500/15 text-red-300 border border-red-500/30',
  CRITICAL: 'bg-red-600/15 text-red-200 border border-red-600/40',
  INFO: 'bg-slate-500/15 text-slate-300 border border-slate-500/30',
};

export const statusStyle = {
  pending: 'bg-amber-500/15 text-amber-300 border border-amber-500/30',
  approved: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
  rejected: 'bg-rose-500/15 text-rose-300 border border-rose-500/30',
  disconnected: 'bg-slate-500/15 text-slate-300 border border-slate-500/30',
  'in-progress': 'bg-brand-500/15 text-brand-300 border border-brand-500/30',
  'not-started': 'bg-slate-500/15 text-slate-300 border border-slate-500/30',
  completed: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
  active: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
  inactive: 'bg-slate-500/15 text-slate-300 border border-slate-500/30',
  paused: 'bg-amber-500/15 text-amber-300 border border-amber-500/30',
  recording: 'bg-rose-500/15 text-rose-300 border border-rose-500/30',
  idle: 'bg-slate-500/15 text-slate-300 border border-slate-500/30',
  stopped: 'bg-slate-500/15 text-slate-300 border border-slate-500/30',
  ONLINE: 'bg-sky-500/15 text-sky-300 border border-sky-500/30',
  MONITORING: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
  WARNING: 'bg-yellow-500/15 text-yellow-300 border border-yellow-500/30',
  CRITICAL: 'bg-red-500/15 text-red-300 border border-red-500/30',
  DISCONNECTED: 'bg-slate-500/15 text-slate-400 border border-slate-500/30',
};

export function prettyLabel(value = '') {
  return value
    .toString()
    .replace(/[_-]/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export const riskStyle = {
  SAFE: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
  LOW: 'bg-yellow-500/15 text-yellow-300 border border-yellow-500/30',
  MEDIUM: 'bg-orange-500/15 text-orange-300 border border-orange-500/30',
  HIGH: 'bg-red-500/15 text-red-300 border border-red-500/30',
  CRITICAL: 'bg-rose-600/20 text-rose-200 border border-rose-500/40',
};

export function riskLevel(score = 0) {
  if (score > 50) return 'HIGH';
  if (score > 20) return 'MEDIUM';
  return 'LOW';
}
