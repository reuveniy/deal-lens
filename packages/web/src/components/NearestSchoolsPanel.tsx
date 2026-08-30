import type { NearbySchool, NearestSchools, SchoolStage } from '@deallens/shared';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client';

const STAGES: SchoolStage[] = ['daycare', 'elementary', 'middle', 'high'];

function StageRow({ stage, near }: { stage: SchoolStage; near: NearbySchool | null }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-2 rounded-lg border border-line-soft bg-surface px-3 py-2">
      <span className="min-w-32 text-[12.5px] font-medium text-muted">{t(`schools.${stage}`)}</span>
      {near ? (
        <>
          <span className="text-[13.5px] font-medium">{near.school.name}</span>
          <span className="ms-auto rounded-full bg-primary-tint px-2.5 py-0.5 text-[12px] font-semibold text-primary-strong">
            {t('schools.km', { km: near.distanceKm })}
          </span>
        </>
      ) : (
        <span className="text-[12.5px] text-faint">{t('schools.none')}</span>
      )}
    </div>
  );
}

/** Lazy-loaded nearest daycare/elementary/middle/high for one deal. */
export function NearestSchoolsPanel({ dealId }: { dealId: string }) {
  const { t } = useTranslation();
  const q = useQuery({
    queryKey: ['deal-schools', dealId],
    queryFn: () => api.dealSchools(dealId),
    staleTime: 10 * 60_000,
  });

  if (q.isLoading)
    return <div className="px-3 py-2 text-[13px] text-muted">{t('schools.loading')}</div>;
  const data = q.data;
  if (!data || !data.located || !data.nearest) {
    return <div className="px-3 py-2 text-[13px] text-faint">{t('schools.notLocated')}</div>;
  }
  const nearest: NearestSchools = data.nearest;
  return (
    <div className="flex flex-col gap-2 p-2">
      <div className="flex items-baseline gap-2">
        <span className="font-display text-[14px] font-semibold">{t('schools.title')}</span>
        <span className="text-[11.5px] text-faint">· {t('schools.approx')}</span>
      </div>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {STAGES.map((s) => (
          <StageRow key={s} stage={s} near={nearest[s]} />
        ))}
      </div>
    </div>
  );
}
