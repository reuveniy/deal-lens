import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';

interface CitySelectProps {
  value: string;
  onChange: (value: string) => void;
  anyLabel?: string;
  className?: string;
}

/** City dropdown backed by /api/cities (localized labels, Hebrew values). */
export function CitySelect({ value, onChange, anyLabel, className }: CitySelectProps) {
  const cities = useQuery({ queryKey: ['cities'], queryFn: api.cities, staleTime: 5 * 60_000 });
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={className ?? 'w-full rounded-lg border border-line px-3 py-2 text-[15px]'}
    >
      {anyLabel !== undefined ? <option value="">{anyLabel}</option> : null}
      {(cities.data?.cities ?? []).map((c) => (
        <option key={c.value} value={c.value}>
          {c.label}
        </option>
      ))}
    </select>
  );
}
