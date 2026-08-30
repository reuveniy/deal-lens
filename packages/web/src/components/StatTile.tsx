interface StatTileProps {
  label: string;
  value: string;
  note?: string;
  tone?: 'default' | 'good' | 'danger';
}

export function StatTile({ label, value, note, tone = 'default' }: StatTileProps) {
  const valueColor =
    tone === 'good' ? 'text-primary-strong' : tone === 'danger' ? 'text-danger' : 'text-ink';
  return (
    <div className="rounded-xl border border-line bg-surface px-4 py-3.5">
      <div className="text-xs text-muted">{label}</div>
      <div className={`mt-0.5 font-display text-2xl font-bold ${valueColor}`}>{value}</div>
      {note ? <div className="mt-0.5 text-[11px] text-faint">{note}</div> : null}
    </div>
  );
}
