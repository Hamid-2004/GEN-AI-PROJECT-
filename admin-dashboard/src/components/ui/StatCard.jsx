export default function StatCard({ label, value, icon: Icon, accent = 'brand', hint }) {
  const accents = {
    brand: 'from-brand-500/20 to-brand-600/5 text-brand-300 border-brand-500/30',
    emerald: 'from-emerald-500/20 to-emerald-600/5 text-emerald-300 border-emerald-500/30',
    amber: 'from-amber-500/20 to-amber-600/5 text-amber-300 border-amber-500/30',
    rose: 'from-rose-500/20 to-rose-600/5 text-rose-300 border-rose-500/30',
    sky: 'from-sky-500/20 to-sky-600/5 text-sky-300 border-sky-500/30',
    violet: 'from-violet-500/20 to-violet-600/5 text-violet-300 border-violet-500/30',
  };
  const a = accents[accent] || accents.brand;
  return (
    <div className="glass-card group relative overflow-hidden p-5 animate-fade-in">
      <div className={`absolute inset-0 bg-gradient-to-br opacity-60 ${a.split(' ')[0]} ${a.split(' ')[1]}`} />
      <div className="relative flex items-start justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</p>
          <p className="mt-2 text-3xl font-extrabold text-white">{value}</p>
          {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
        </div>
        {Icon && (
          <div className={`grid h-11 w-11 place-items-center rounded-xl border bg-white/5 ${a.split(' ').slice(2).join(' ')}`}>
            <Icon size={22} />
          </div>
        )}
      </div>
    </div>
  );
}
