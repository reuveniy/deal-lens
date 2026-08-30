interface Stat {
  label: string;
  value: string;
}

/** A compact row of headline numbers (buyer results / one-pager). */
export function StatRow({ stats }: { stats: Stat[] }) {
  return (
    <div className="flex flex-wrap gap-3">
      {stats.map((s) => (
        <div key={s.label} className="rounded-xl border border-line bg-surface px-4 py-3">
          <div className="text-[12px] text-muted">{s.label}</div>
          <div className="mt-0.5 font-display text-xl font-bold">{s.value}</div>
        </div>
      ))}
    </div>
  );
}

export const fmtPriceShort = (n: number | null): string => {
  if (n === null) return '—';
  if (n >= 1_000_000)
    return `${(n / 1_000_000).toLocaleString('he-IL', { maximumFractionDigits: 2 })} מ׳ ₪`;
  return `${n.toLocaleString('he-IL')} ₪`;
};
