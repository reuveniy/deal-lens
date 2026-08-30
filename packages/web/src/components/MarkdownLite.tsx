import type { ReactNode } from 'react';

/**
 * Minimal, safe markdown renderer for short LLM prose: **bold**, line breaks,
 * and `- `/`• ` bullets. No HTML injection — the text is parsed into React
 * nodes, never set as innerHTML.
 */
function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null = re.exec(text);
  let i = 0;
  while (m !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    nodes.push(<strong key={i++}>{m[1]}</strong>);
    last = m.index + m[0].length;
    m = re.exec(text);
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export function MarkdownLite({ text, className }: { text: string; className?: string }) {
  const lines = text.split('\n');
  return (
    <div className={className ?? 'flex flex-col gap-1.5 text-[15px] leading-relaxed'}>
      {lines.map((line, i) => {
        const trimmed = line.trim();
        // The rendered text is immutable per render — line index is a stable key.
        // biome-ignore lint/suspicious/noArrayIndexKey: static text lines, never reordered
        if (trimmed === '') return <div key={i} className="h-1" />;
        const bullet = /^([-•*])\s+/.test(trimmed);
        const content = bullet ? trimmed.replace(/^([-•*])\s+/, '') : trimmed;
        return bullet ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: static text lines, never reordered
          <div key={i} className="flex gap-2">
            <span className="text-primary">•</span>
            <span>{renderInline(content)}</span>
          </div>
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: static text lines, never reordered
          <div key={i}>{renderInline(content)}</div>
        );
      })}
    </div>
  );
}
