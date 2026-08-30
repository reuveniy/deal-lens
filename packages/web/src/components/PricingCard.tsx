import type { PricingResult } from '@deallens/shared';
import { useTranslation } from 'react-i18next';
import { fmtPriceShort } from './StatRow';

const CONFIDENCE_TONE: Record<string, string> = {
  tight: 'border-primary-soft bg-primary-tint text-primary-strong',
  moderate: 'border-line bg-surface text-ink',
  wide: 'border-premium-line bg-premium-tint text-premium',
};

const fmtPpsqm = (n: number | null): string =>
  n === null ? '—' : `${n.toLocaleString('he-IL')} ₪`;

/**
 * The AVM estimate + confidence band (the ground truth the memo narrates). When
 * comps are too thin it shows the "not enough data" state instead of a number.
 */
export function PricingCard({ result }: { result: PricingResult }) {
  const { t } = useTranslation();

  if (!result.enoughData || result.estimate === null) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-5 text-[14px] text-muted">
        {t('sell.pricing.notEnough', { count: result.comps })}
      </div>
    );
  }

  const tone = CONFIDENCE_TONE[result.confidence] ?? CONFIDENCE_TONE.moderate;
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-2xl border border-primary-soft bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[13px] text-muted">{t('sell.pricing.estimate')}</div>
          <span className={`rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium ${tone}`}>
            {t(`sell.pricing.confidence.${result.confidence}`)}
          </span>
        </div>
        <div className="mt-1 font-display text-4xl font-bold text-primary-strong">
          {fmtPriceShort(result.estimate)}
        </div>
        <div className="mt-1 text-[14px] text-muted">
          {t('sell.pricing.band')}:{' '}
          <b dir="ltr">
            {fmtPriceShort(result.low)} – {fmtPriceShort(result.high)}
          </b>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Stat label={t('sell.pricing.pointPpsqm')} value={fmtPpsqm(result.pointPpsqm)} />
        <Stat label={t('sell.pricing.compMedian')} value={fmtPpsqm(result.compMedianPpsqm)} />
        <Stat
          label={t('sell.pricing.comps')}
          value={`${result.comps.toLocaleString('he-IL')} · ${t(
            `sell.pricing.scope.${result.compScope}`,
          )}`}
        />
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-4 py-3">
      <div className="text-[12px] text-muted">{label}</div>
      <div className="mt-0.5 font-display text-lg font-bold">{value}</div>
    </div>
  );
}
