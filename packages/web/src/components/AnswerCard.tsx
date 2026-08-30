import type { AskResponse } from '@deallens/shared';
import { useTranslation } from 'react-i18next';

interface AnswerCardProps {
  response: AskResponse;
}

/**
 * The grounded answer anatomy (docs/UX_DESIGN.md pattern #1): narration, then
 * an evidence chip; honest-gap and degraded modes are first-class states.
 */
export function AnswerCard({ response }: AnswerCardProps) {
  const { t } = useTranslation();
  const { result, narration, mode } = response;
  const { aggregates } = result;

  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-primary-soft bg-surface p-4">
      {mode === 'fallback' ? (
        <div className="rounded-lg border border-premium-line bg-premium-tint px-3 py-2 text-[12.5px]">
          {t('buy.fallbackBanner')}
        </div>
      ) : null}

      {!result.enoughData ? (
        <div className="text-[14.5px] leading-relaxed">
          {t('buy.notEnough', { count: aggregates.count })}
        </div>
      ) : narration ? (
        <div className="whitespace-pre-line text-[15px] leading-relaxed">
          {narration.replace(/\*\*/g, '')}
        </div>
      ) : (
        <div className="text-[14px] leading-relaxed text-muted">{t('buy.noAnswer')}</div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-primary-tint px-2.5 py-1 text-[12px] font-semibold text-primary-strong">
          {t('buy.evidence', { count: aggregates.count })}
        </span>
        <span className="text-[12px] text-faint">{t('buy.source')}</span>
      </div>
    </div>
  );
}
