import { useEffect, useRef, useState } from 'react';

/**
 * A drop-in replacement for useState that persists the value to localStorage
 * under `key`, so returning to a page (navigation, reload, or a new session)
 * restores the last value the user entered. Reads are guarded (private mode /
 * blocked storage throw) and fall back to `initial`.
 *
 *   const [income, setIncome] = usePersistedState('buy.mortgage.income', '20000');
 *
 * Namespace keys per page+field (e.g. 'buy.mortgage.income') so pages never
 * collide. Values are JSON-serialized; keep them plain data.
 */
export function usePersistedState<T>(key: string, initial: T): [T, (v: T) => void] {
  const storageKey = `dl.form.${key}`;
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw !== null ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });

  // Persist on change (skip the very first render — it's just the loaded value).
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    try {
      localStorage.setItem(storageKey, JSON.stringify(value));
    } catch {
      // storage unavailable — the value simply won't persist
    }
  }, [storageKey, value]);

  return [value, setValue];
}
