import type { ReactNode } from 'react';

interface PanelProps {
  title: string;
  hint?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export function Panel({ title, hint, actions, children }: PanelProps) {
  return (
    <section className="rounded-xl border border-line bg-surface p-4">
      <div className="mb-3 flex items-center gap-3">
        <h2 className="font-display text-[15px] font-semibold">{title}</h2>
        {hint ? <span className="text-[11px] text-faint">{hint}</span> : null}
        {actions ? <div className="ms-auto">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}
