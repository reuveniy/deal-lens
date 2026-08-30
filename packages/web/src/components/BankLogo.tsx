import type { Bank } from '@deallens/shared';

/**
 * Brand-styled emblem for each lender. These are ORIGINAL geometric marks drawn
 * in each bank's brand color — deliberately not reproductions of the banks'
 * trademarked logos, which need licensed assets to embed. The mark still gives
 * every bank a distinct, recognizable badge in the picker.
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
