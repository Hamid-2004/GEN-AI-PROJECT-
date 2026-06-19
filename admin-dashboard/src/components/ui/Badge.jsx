import { severityStyle, statusStyle, riskStyle, prettyLabel } from '../../lib/format.js';

export function StatusBadge({ status }) {
  const cls = statusStyle[status] || 'bg-slate-500/15 text-slate-300 border border-slate-500/30';
  return <span className={`badge ${cls}`}>{prettyLabel(status)}</span>;
}

export function SeverityBadge({ severity }) {
  const cls = severityStyle[severity] || severityStyle.MEDIUM;
  return <span className={`badge ${cls}`}>{severity}</span>;
}

export function RiskBadge({ level, score }) {
  const cls = riskStyle[level] || riskStyle.LOW;
  return (
    <span className={`badge ${cls}`}>
      {level}
      {score !== undefined ? ` · ${score}` : ''}
    </span>
  );
}

export function VerificationBadge({ status }) {
  const map = {
    VERIFIED: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
    UNVERIFIED: 'bg-red-500/15 text-red-300 border border-red-500/30',
    PENDING: 'bg-yellow-500/15 text-yellow-300 border border-yellow-500/30',
  };
  const cls = map[status] || map.PENDING;
  return <span className={`badge ${cls}`}>{prettyLabel(status || 'PENDING')}</span>;
}

export function ProctorStateBadge({ state }) {
  const cls = statusStyle[state] || statusStyle.ONLINE;
  return <span className={`badge ${cls}`}>{prettyLabel(state || 'ONLINE')}</span>;
}

export function AiRiskBadge({ level, score }) {
  return <RiskBadge level={level || 'SAFE'} score={score} />;
}

export function Badge({ children, className = '' }) {
  return <span className={`badge ${className}`}>{children}</span>;
}
