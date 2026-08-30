import type { BuyerType, WorkbenchClientInput, WorkbenchClientResult } from '@deallens/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { CitySelect } from '../../components/CitySelect';
import { DealsTable } from '../../components/DealsTable';
import { GoogleSignInButton } from '../../components/GoogleSignInButton';
import { StatRow, fmtPriceShort } from '../../components/StatRow';

const BUYER_TYPES: BuyerType[] = ['single', 'upgrader', 'investor'];

export function WorkbenchPage() {
  const { t } = useTranslation();
  const me = useQuery({ queryKey: ['me'], queryFn: api.me });
  // This advisor's saved roster — private to their account (loaded once signed in).
  const saved = useQuery({
    queryKey: ['advisor-clients'],
    queryFn: api.advisorClients,
    enabled: me.data?.email != null,
  });
  const [clients, setClients] = useState<WorkbenchClientInput[] | null>(null);
  const idCounter = useRef(0);

  const compute = useMutation({ mutationFn: (cs: WorkbenchClientInput[]) => api.workbench(cs) });
  const runCompute = compute.mutate;

  // Hydrate the local roster from the account's saved clients exactly once.
  useEffect(() => {
    if (saved.data && clients === null) setClients(saved.data.clients);
  }, [saved.data, clients]);

  // Deterministic-first: recompute (and persist) the whole roster whenever it
  // changes. No LLM — the numbers are pure engine output.
  useEffect(() => {
    if (clients && clients.length > 0) runCompute(clients);
  }, [clients, runCompute]);

  if (me.isLoading) {
    return <div className="mx-auto max-w-5xl px-6 py-12 text-muted">{t('common.loading')}</div>;
  }

  // Login is required — records are kept per advisor account and never shared.
  if (!me.data?.email) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">{t('advisors.workbench.title')}</h1>
        <p className="text-[14px] leading-relaxed text-muted">
          {t('advisors.workbench.loginRequired')}
        </p>
        <GoogleSignInButton href={api.googleLoginUrl('/advisors/workbench')} />
      </div>
    );
  }

  const roster = clients ?? [];

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-6 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('advisors.workbench.title')}</h1>
        <p className="mt-1 text-muted">{t('advisors.workbench.subtitle')}</p>
      </div>

      <AddClientForm
        onAdd={(draft) => {
          idCounter.current += 1;
          setClients((cs) => [...(cs ?? []), { ...draft, id: `c-${idCounter.current}` }]);
        }}
      />

      {compute.data ? (
        <StatRow
          stats={[
            {
              label: t('advisors.workbench.clientCount'),
              value: compute.data.clientCount.toLocaleString('he-IL'),
            },
            {
              label: t('advisors.workbench.totalBudget'),
              value: fmtPriceShort(compute.data.totalBudget),
            },
          ]}
        />
      ) : null}

      {compute.isError ? (
        <div className="rounded-lg border border-danger-line bg-danger-tint px-4 py-3 text-[14px] text-danger">
          {t('common.error')}
        </div>
      ) : null}

      <div className="flex flex-col gap-4">
        {(compute.data?.clients ?? []).map((c) => (
          <ClientCard
            key={c.id}
            client={c}
            onRemove={() => setClients((cs) => (cs ?? []).filter((x) => x.id !== c.id))}
          />
        ))}
      </div>

      {roster.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-6 text-center text-[14px] text-muted">
          {t('advisors.workbench.empty')}
        </div>
      ) : null}

      <p className="text-[12px] text-faint">{t('advisors.workbench.note')}</p>
    </div>
  );
}

type Draft = Omit<WorkbenchClientInput, 'id'>;

function AddClientForm({ onAdd }: { onAdd: (draft: Draft) => void }) {
  const { t } = useTranslation();
  const [label, setLabel] = useState('');
  const [income, setIncome] = useState('20000');
  const [cash, setCash] = useState('500000');
  const [buyerType, setBuyerType] = useState<BuyerType>('single');
  const [city, setCity] = useState('');

  const submit = () => {
    const trimmed = label.trim();
    if (!trimmed) return;
    onAdd({
      label: trimmed,
      netMonthlyIncome: Math.round(Number(income) || 0),
      cashOnHand: Math.round(Number(cash) || 0),
      buyerType,
      city: city || undefined,
      annualRatePct: 5,
      termYears: 25,
    });
    setLabel('');
  };

  return (
    <div className="grid gap-3 rounded-2xl border border-line bg-surface p-4 md:grid-cols-2">
      <Field label={t('advisors.workbench.label')}>
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={t('advisors.workbench.labelPlaceholder')}
          className="w-full rounded-lg border border-line px-3 py-2 text-[15px]"
        />
      </Field>
      <Field label={t('advisors.workbench.city')}>
        <CitySelect value={city} onChange={setCity} anyLabel={t('advisors.workbench.anyCity')} />
      </Field>
      <Field label={t('advisors.workbench.income')}>
        <input
          type="number"
          dir="ltr"
          value={income}
          onChange={(e) => setIncome(e.target.value)}
          className="w-full rounded-lg border border-line px-3 py-2 text-[15px]"
        />
      </Field>
      <Field label={t('advisors.workbench.cash')}>
        <input
          type="number"
          dir="ltr"
          value={cash}
          onChange={(e) => setCash(e.target.value)}
          className="w-full rounded-lg border border-line px-3 py-2 text-[15px]"
        />
      </Field>
      <Field label={t('advisors.workbench.buyerType')}>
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
              {t(`advisors.workbench.${bt}`)}
            </button>
          ))}
        </div>
      </Field>
      <div className="flex items-end">
        <button
          type="button"
          onClick={submit}
          disabled={label.trim().length === 0}
          className="rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50"
        >
          {t('advisors.workbench.add')}
        </button>
      </div>
    </div>
  );
}

function ClientCard({
  client,
  onRemove,
}: {
  client: WorkbenchClientResult;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const m = client.mortgage;
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="font-display text-lg font-bold">{client.label}</div>
          <div className="text-[12.5px] text-muted">
            {t(`advisors.workbench.${client.buyerType}`)}
            {client.city ? ` · ${client.city}` : ''}
          </div>
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="rounded-md border border-line px-2 py-1 text-[11.5px] font-medium text-muted hover:border-danger-line hover:text-danger"
        >
          {t('advisors.workbench.remove')}
        </button>
      </div>

      <div className="mt-3 flex flex-col gap-1">
        <div className="text-[12px] text-muted">{t('advisors.workbench.budget')}</div>
        <div className="font-display text-3xl font-bold text-primary-strong">
          {fmtPriceShort(m.budget)}
        </div>
        <div className="text-[12.5px] text-muted">
          {t('advisors.workbench.binding')}:{' '}
          <b>
            {t(
              m.binding === 'income'
                ? 'advisors.workbench.bindingIncome'
                : 'advisors.workbench.bindingEquity',
            )}
          </b>
        </div>
      </div>

      <div className="mt-3">
        <StatRow
          stats={[
            {
              label: t('advisors.workbench.maxPayment'),
              value: `${m.maxMonthlyPayment.toLocaleString('he-IL')} ₪`,
            },
            {
              label: t('advisors.workbench.ltv'),
              value: `${Math.round(m.ltvCeiling * 100)}%`,
            },
            {
              label: t('advisors.workbench.matchingLabel'),
              value: m.matchingDeals.toLocaleString('he-IL'),
            },
          ]}
        />
      </div>

      {client.enoughData ? (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="rounded-lg border border-line px-3 py-1.5 text-[13px] font-medium text-muted hover:border-primary-soft"
          >
            {open ? t('advisors.workbench.hideDeals') : t('advisors.workbench.showDeals')}
          </button>
          {open ? (
            <div className="mt-3">
              <DealsTable deals={m.sampleDeals} total={m.matchingDeals} />
            </div>
          ) : null}
        </div>
      ) : (
        <div className="mt-3 rounded-lg border border-line bg-line-soft/40 px-3 py-2 text-[13px] text-muted">
          {t('advisors.workbench.notEnough')}
        </div>
      )}
    </div>
  );
}

// A caption + control wrapper. Uses a div (not <label>) because the control can
// be a composite (button-group / custom select) with no single labelable input.
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] text-muted">{label}</span>
      {children}
    </div>
  );
}
