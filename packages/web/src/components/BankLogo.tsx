import type { Bank } from '@deallens/shared';
import { useState } from 'react';

// Real logo files, served from /banks/. When a file exists the bank's actual
// logo is shown; otherwise the brand emblem below is the fallback. Two formats
// are tried (svg then png) so either can be dropped in.
const LOGO_SOURCES = (id: string) => [`/banks/${id}.svg`, `/banks/${id}.png`];

/**
 * Brand-styled emblem fallback for a lender — an ORIGINAL geometric mark in the
 * bank's brand color, used only when no real logo file is present under /banks/.
 */
function Glyph({ id }: { id: string }) {
  switch (id) {
    case 'mizrahi': // three ascending bars
      return (
        <>
          <rect x="6" y="15" width="4" height="7" rx="1" fill="#fff" />
          <rect x="12" y="10" width="4" height="12" rx="1" fill="#fff" />
          <rect x="18" y="6" width="4" height="16" rx="1" fill="#fff" />
        </>
      );
    case 'leumi': // concentric arcs
      return (
        <>
          <circle cx="14" cy="14" r="8" fill="none" stroke="#fff" strokeWidth="2.4" />
          <circle cx="14" cy="14" r="3" fill="#fff" />
        </>
      );
    case 'hapoalim': // three arches (hive)
      return (
        <path
          d="M6 20a8 8 0 0116 0"
          fill="none"
          stroke="#fff"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      );
    case 'discount': // upward chevron
      return (
        <path
          d="M6 18l8-8 8 8"
          fill="none"
          stroke="#fff"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case 'jerusalem': // gate / arch
      return (
        <path
          d="M8 21v-6a6 6 0 0112 0v6"
          fill="none"
          stroke="#fff"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      );
    case 'beinleumi': // linked squares
      return (
        <>
          <rect
            x="6"
            y="6"
            width="9"
            height="9"
            rx="1.5"
            fill="none"
            stroke="#fff"
            strokeWidth="2.2"
          />
          <rect x="13" y="13" width="9" height="9" rx="1.5" fill="#fff" />
        </>
      );
    case 'mercantile': // diamond
      return <path d="M14 6l8 8-8 8-8-8z" fill="#fff" />;
    default:
      return <circle cx="14" cy="14" r="7" fill="#fff" />;
  }
}

export function BankLogo({ bank, size = 36 }: { bank: Bank; size?: number }) {
  const sources = LOGO_SOURCES(bank.id);
  const [attempt, setAttempt] = useState(0);

  // Show the real logo file (white tile so transparent logos read on any bg).
  if (attempt < sources.length) {
    return (
      <span
        className="flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-white"
        style={{ width: size, height: size }}
      >
        <img
          src={sources[attempt]}
          alt={bank.nameEn}
          className="max-h-full max-w-full object-contain p-1"
          onError={() => setAttempt((a) => a + 1)}
        />
      </span>
    );
  }

  // Fallback: the brand emblem (no real logo file present).
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-lg"
      style={{ background: bank.brandColor, width: size, height: size }}
      aria-hidden="true"
    >
      <svg width={size * 0.72} height={size * 0.72} viewBox="0 0 28 28">
        <Glyph id={bank.id} />
      </svg>
    </span>
  );
}
