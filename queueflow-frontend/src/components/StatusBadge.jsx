const BADGE_CLASSES = {
  BOOKED: 'bg-blue-100 text-blue-800 ring-blue-600/20',
  SERVING: 'bg-amber-100 text-amber-800 ring-amber-600/20',
  COMPLETED: 'bg-emerald-100 text-emerald-800 ring-emerald-600/20',
  CANCELLED: 'bg-rose-100 text-rose-800 ring-rose-600/20',
  NO_SHOW: 'bg-slate-200 text-slate-700 ring-slate-500/20',
  AVAILABLE: 'bg-emerald-100 text-emerald-800 ring-emerald-600/20',
  BLOCKED: 'bg-slate-200 text-slate-700 ring-slate-500/20',
  APPROVED: 'bg-emerald-100 text-emerald-800 ring-emerald-600/20',
  PENDING: 'bg-amber-100 text-amber-800 ring-amber-600/20',
  INACTIVE: 'bg-rose-100 text-rose-800 ring-rose-600/20',
};

export default function StatusBadge({ status, label }) {
  const key = String(status || '').toUpperCase();
  const style = BADGE_CLASSES[key] || 'bg-slate-100 text-slate-700 ring-slate-500/20';
  const display = label || key.replace('_', ' ');

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${style}`}
    >
      {key === 'SERVING' && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-600" />}
      {display}
    </span>
  );
}
