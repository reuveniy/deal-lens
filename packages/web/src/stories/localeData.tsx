import type { Decorator } from '@storybook/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

// Storybook's dual-pane decorator renders every story twice — once in a Hebrew
// (RTL) i18n instance and once in an English (LTR) one. The app's data client
// (`api/client.ts`) keys its fetch URLs off a single shared i18n instance and
// TanStack Query dedupes across the two panes, so a URL-`?locale=`-aware mock
// alone cannot feed the two panes different-language data. These helpers key off
// the pane's OWN i18n context (read synchronously via `useTranslation`), which is
// the only reliable per-pane signal.

/** One `[queryKey, data]` pair to preload into a story's QueryClient cache. */
export type Seed = readonly [queryKey: readonly unknown[], data: unknown];

function SeededQueries({
  he,
  en,
  children,
}: {
  he: readonly Seed[];
  en: readonly Seed[];
  children: ReactNode;
}) {
  const { i18n } = useTranslation();
  // A fresh client per pane (so the two panes never share cache), preloaded with
  // this pane's language fixtures. staleTime/gcTime Infinity ⇒ the seeded data is
  // always fresh, so the page renders it without ever hitting the network.
  const [client] = useState(() => {
    const qc = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          staleTime: Number.POSITIVE_INFINITY,
          gcTime: Number.POSITIVE_INFINITY,
        },
      },
    });
    for (const [key, data] of i18n.language === 'en' ? en : he) qc.setQueryData(key, data);
    return qc;
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

/**
 * Decorator that gives a story's page/component its own per-pane QueryClient,
 * preloaded so the RTL pane shows Hebrew data and the LTR pane English data.
 * Use for stories whose visible data arrives through a `useQuery` on mount.
 */
export function seedByLocale(he: readonly Seed[], en: readonly Seed[]): Decorator {
  return (Story) => (
    <SeededQueries he={he} en={en}>
      <Story />
    </SeededQueries>
  );
}

/**
 * Render-prop that hands the child this pane's language variant of a value.
 * Use for stories that pass literal content as props/args (no fetch): the RTL
 * pane receives `he`, the LTR pane `en`.
 */
export function ByLang<T>({
  he,
  en,
  children,
}: {
  he: T;
  en: T;
  children: (value: T) => ReactNode;
}) {
  const { i18n } = useTranslation();
  return <>{children(i18n.language === 'en' ? en : he)}</>;
}
