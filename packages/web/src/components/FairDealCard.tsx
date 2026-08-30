import type { FairDealResult } from '@deallens/shared';
import { useTranslation } from 'react-i18next';

const TONE: Record<string, string> = {
  well_below: 'border-primary-soft bg-primary-tint text-primary-strong',
  below: 'border-primary-soft bg-primary-tint text-primary-strong',
  fair: 'border-line bg-surface text-ink',
  above: 'border-premium-line bg-premium-tint text-premium',
  well_above: 'border-danger-line bg-danger-tint text-danger',
  not_enough_data: 'border-line bg-surface text-muted',
};

export function FairDealCard({ result }: { result: FairDealResult }) {
  const { t } = useTranslation();
  const tone = TONE[result.verdict] ?? TONE.fair;
  return (
    <div className={`flex flex-col gap-2 rounded-xl border p-4 ${tone}`}>
      <div className="font-display text-xl font-bold">
        {t(`fairdeal.verdict.${result.verdict}`)}
      </div>
      {result.verdict !== 'not_enough_data' ? (
        <>
          <div className="flex flex-wrap gap-4 text-[13px]">
            <span>
              {t('fairdeal.askingPpsqm')}: <b>{result.askingPpsqm.toLocaleString('he-IL')} ₪</b>
            </span>
            {result.compMedianPpsqm !== null ? (
              <span>
                {t('fairdeal.compMedian')}:{' '}
                <b>{result.compMedianPpsqm.toLocaleString('he-IL')} ₪</b>
              </span>
            ) : null}
            {result.deltaPct !== null ? (
              <span>
                {t('fairdeal.delta')}:{' '}
                <b dir="ltr">
                  {result.deltaPct > 0 ? '+' : ''}
                  {result.deltaPct}%
                </b>
              </span>
            ) : null}
          </div>
          <div className="text-[12px] opacity-80">
            {t('fairdeal.comps', { count: result.comps })}
          </div>
        </>
      ) : null}
    </div>
  );
}
