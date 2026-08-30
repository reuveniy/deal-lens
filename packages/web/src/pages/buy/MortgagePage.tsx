import type { BuyerType, MortgageInput } from '@deallens/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { CitySelect } from '../../components/CitySelect';
import { DealsTable } from '../../components/DealsTable';
import { LoginGate } from '../../components/LoginGate';
import { SendToBanksModal } from '../../components/SendToBanksModal';
import { StatRow, fmtPriceShort } from '../../components/StatRow';

const BUYER_TYPES: BuyerType[] = ['single', 'upgrader', 'investor'];

export function MortgagePage() {
  const { t } = useTranslation();
  const [income, setIncome] = useState('20000');
  const [cash, setCash] = useState('500000');
  const [buyerType, setBuyerType] = useState<BuyerType>('single');
  const [city, setCity] = useState('');

  const mortgage = useMutation({ mutationFn: (input: MortgageInput) => api.mortgage(input) });
  const me = useQuery({ queryKey: ['me'], queryFn: api.me });
  const [sendOpen, setSendOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const devLogin = useMutation({
    mutationFn: api.devLogin,
    onSuccess: async () => {
      await me.refetch();
      setLoginOpen(false);
      setSendOpen(true);
    },
  });

  // The Google callback returns to this page with ?login=failed on error.
  const loginFailed = new URLSearchParams(window.location.search).get('login') === 'failed';

  // "Send to bank" requires a signed-in user: gate the click behind Google login.
  const clickSend = () => {
    if (me.data?.email) setSendOpen(true);
    else setLoginOpen(true);
  };

  const submit = () => {
    mortgage.mutate({
      netMonthlyIncome: Math.round(Number(income) || 0),
      cashOnHand: Math.round(Number(cash) || 0),
      buyerType,
      city: city || undefined,
      annualRatePct: 5,
      termYears: 25,
    });
  };

  const r = mortgage.data;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5 px-6 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('mortgage.title')}</h1>
        <p className="mt-1 text-muted">{t('mortgage.subtitle')}</p>
      </div>

      <div className="grid gap-3 rounded-2xl border border-line bg-surface p-4 md:grid-cols-2">
        <Field label={t('mortgage.income')}>
          <input
            type="number"
            dir="ltr"
            value={income}
            onChange={(e) => setIncome(e.target.value)}
            className="w-full rounded-lg border border-line px-3 py-2 text-[15px]"
          />
        </Field>
        <Field label={t('mortgage.cash')}>
          <input
            type="number"
            dir="ltr"
            value={cash}
            onChange={(e) => setCash(e.target.value)}
            className="w-full rounded-lg border border-line px-3 py-2 text-[15px]"
          />
        </Field>
        <Field label={t('mortgage.buyerType')}>
          <div className="flex flex-wrap gap-2">
            {BUYER_TYPES.map((bt) => (
              <button
                key={bt}
                type="button"
                onClick={() => setBuyerType(bt)}
                className={`rounded-full border px-3 py-1.5 text-[13px] ${
                  buyerType === bt
                    ? 'border-primary bg-primary-tint font-semibold text-primary-strong'
                    : 'border-line text-muted'
                }`}
              >
                {t(`mortgage.${bt}`)}
              </button>
            ))}
          </div>
        </Field>
        <Field label={t('mortgage.city')}>
          <CitySelect value={city} onChange={setCity} anyLabel={t('mortgage.anyCity')} />
        </Field>
        <div className="md:col-span-2">
          <button
            type="button"
            onClick={submit}
            disabled={mortgage.isPending}
            className="rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50"
          >
            {t('mortgage.compute')}
          </button>
        </div>
      </div>

      {r ? (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border border-primary-soft bg-surface p-4">
            <div className="text-[13px] text-muted">{t('mortgage.budget')}</div>
            <div className="font-display text-4xl font-bold text-primary-strong">
              {fmtPriceShort(r.budget)}
            </div>
            <div className="mt-1 text-[13px] text-muted">
              {t('mortgage.binding')}:{' '}
              <b>
                {t(r.binding === 'income' ? 'mortgage.bindingIncome' : 'mortgage.bindingEquity')}
              </b>
            </div>
          </div>
          <StatRow
            stats={[
              {
                label: t('mortgage.maxPayment'),
                value: `${r.maxMonthlyPayment.toLocaleString('he-IL')} ₪`,
              },
              { label: t('mortgage.maxLoan'), value: fmtPriceShort(r.maxLoanByIncome) },
              {
                label: t('mortgage.matchingLabel'),
                value: r.matchingDeals.toLocaleString('he-IL'),
              },
            ]}
          />
          <DealsTable deals={r.sampleDeals} total={r.matchingDeals} />
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={clickSend}
              className="w-fit rounded-xl bg-ink px-6 py-3 font-semibold text-white"
              title={me.data?.email ? undefined : t('sendbank.premium')}
            >
              {t('sendbank.button')}
              {me.data?.email ? '' : ` · ${t('sendbank.premium')}`}
            </button>
          </div>
          <div className="text-[12px] text-faint">{t('mortgage.note')}</div>
          <LoginGate
            open={loginOpen}
            onClose={() => setLoginOpen(false)}
            returnTo="/buy/mortgage"
            googleEnabled={me.data?.googleEnabled ?? false}
            devLoginEnabled={me.data?.devLoginEnabled ?? false}
            onDevLogin={() => devLogin.mutate()}
            failed={loginFailed}
          />
          <SendToBanksModal open={sendOpen} budget={r.budget} onClose={() => setSendOpen(false)} />
        </div>
      ) : null}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] text-muted">{label}</span>
      {children}
    </label>
  );
}
