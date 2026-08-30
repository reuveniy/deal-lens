import type { MaritalStatus } from '@deallens/shared';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client';
import { BankBadge } from './BankBadge';
import { fmtPriceShort } from './StatRow';

export function SendToBanksModal({
  open,
  budget,
  onClose,
}: {
  open: boolean;
  budget: number;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const banks = useQuery({ queryKey: ['banks'], queryFn: api.banks, enabled: open });
  const delegation = useQuery({
    queryKey: ['delegation'],
    queryFn: api.delegation,
    enabled: open,
  });
  const [selected, setSelected] = useState<string[]>([]);
  const [phone, setPhone] = useState('');
  const [marital, setMarital] = useState<MaritalStatus>('single');
  const [docCount, setDocCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const upload = useMutation({
    mutationFn: (f: File) => api.uploadDocument(f),
    onSuccess: (r) => setDocCount(r.uploaded),
  });
  const validate = useMutation({
    mutationFn: api.validateDelegation,
    onSuccess: () => delegation.refetch(),
    onError: () => delegation.refetch(),
  });
  const send = useMutation({ mutationFn: api.sendToBanks });

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const d = delegation.data;
  const canSend =
    selected.length > 0 &&
    /^0\d{1,2}-?\d{7}$/.test(phone) &&
    docCount > 0 &&
    d?.userGranted === true &&
    d?.platformConfigured === true;

  const doSend = () => {
    setError(null);
    if (selected.length === 0) return setError(t('sendbank.needBanks'));
    if (!/^0\d{1,2}-?\d{7}$/.test(phone)) return setError(t('sendbank.needPhone'));
    if (docCount === 0) return setError(t('sendbank.needDocs'));
    send.mutate({ budget, bankIds: selected, phone, maritalStatus: marital });
  };

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/40" />
        <Dialog.Content
          dir={i18n.dir()}
          className="fixed inset-x-4 top-[5vh] z-50 mx-auto flex max-h-[90vh] max-w-2xl flex-col gap-4 overflow-auto rounded-xl border border-line bg-surface p-5 shadow-2xl focus:outline-none"
        >
          <div className="flex items-center gap-3">
            <Dialog.Title className="font-display text-[17px] font-semibold">
              {t('sendbank.title')}
            </Dialog.Title>
            <Dialog.Close className="ms-auto rounded-md border border-line px-2.5 py-1 text-[13px] text-muted">
              {t('sendbank.close')}
            </Dialog.Close>
          </div>
          <div className="rounded-lg bg-primary-tint px-3 py-2 text-[13.5px] text-primary-strong">
            {t('sendbank.budgetLine', { budget: fmtPriceShort(budget) })}
          </div>

          {send.data ? (
            <div className="flex flex-col gap-2">
              <div
                className={`rounded-lg border px-3 py-2 text-[14px] ${
                  send.data.allOk
                    ? 'border-primary-soft bg-primary-tint text-primary-strong'
                    : 'border-premium-line bg-premium-tint text-premium'
                }`}
              >
                {send.data.allOk ? t('sendbank.sentOk') : t('sendbank.sentPartial')}
              </div>
              {send.data.sent.map((s) => (
                <div key={s.bankId} className="flex items-center gap-2 text-[13px]">
                  <span>
                    {(() => {
                      const b = banks.data?.banks.find((x) => x.id === s.bankId);
                      return b ? (i18n.language === 'en' ? b.nameEn : b.nameHe) : s.bankId;
                    })()}
                  </span>
                  <span className={s.ok ? 'text-primary-strong' : 'text-danger'}>
                    {s.ok ? '✓' : `✗ ${s.error ?? ''}`}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <>
              <Section title={t('sendbank.stepBanks')}>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(banks.data?.banks ?? []).map((b) => (
                    <BankBadge
                      key={b.id}
                      bank={b}
                      selected={selected.includes(b.id)}
                      onToggle={toggle}
                    />
                  ))}
                </div>
              </Section>

              <Section title={t('sendbank.stepDetails')}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[12.5px] text-muted">{t('sendbank.phone')}</span>
                    <input
                      dir="ltr"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="050-1234567"
                      className="rounded-lg border border-line px-3 py-2 text-[14px]"
                    />
                  </label>
                  <div className="flex flex-col gap-1">
                    <span className="text-[12.5px] text-muted">{t('sendbank.marital')}</span>
                    <div className="flex gap-2">
                      {(['single', 'married'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMarital(m)}
                          className={`rounded-full border px-3 py-1.5 text-[13px] ${
                            marital === m
                              ? 'border-primary bg-primary-tint font-semibold text-primary-strong'
                              : 'border-line text-muted'
                          }`}
                        >
                          {t(`sendbank.${m}`)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </Section>

              <Section title={t('sendbank.stepDocs')}>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/pdf,image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) upload.mutate(f);
                  }}
                />
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={upload.isPending}
                    className="rounded-lg border border-line px-3.5 py-2 text-[13.5px] font-medium"
                  >
                    {t('sendbank.uploadDocs')}
                  </button>
                  <span className="text-[13px] text-muted">
                    {t('sendbank.uploaded', { count: docCount })}
                  </span>
                </div>
              </Section>

              <Section title={t('sendbank.stepDelegation')}>
                {!d?.platformConfigured ? (
                  <div className="rounded-lg border border-premium-line bg-premium-tint px-3 py-2 text-[13px] text-premium">
                    {t('sendbank.notConfigured')}
                  </div>
                ) : d.userGranted ? (
                  <div className="text-[14px] font-medium text-primary-strong">
                    {t('sendbank.granted')}
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <div className="text-[13px] text-muted">{t('sendbank.delegationIntro')}</div>
                    <div className="rounded-lg bg-line-soft px-3 py-2 text-[12.5px] leading-relaxed">
                      {t('sendbank.delegationHelp', { sender: d.senderAddress ?? '—' })}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => validate.mutate()}
                        disabled={validate.isPending}
                        className="rounded-lg border border-line px-3 py-1.5 text-[13px] font-medium disabled:opacity-50"
                      >
                        {validate.isPending ? t('sendbank.validating') : t('sendbank.validate')}
                      </button>
                      {validate.isError ? (
                        <span className="text-[12px] text-danger">
                          {t('sendbank.notConfigured')}
                        </span>
                      ) : null}
                    </div>
                  </div>
                )}
              </Section>

              {error ? <div className="text-[13px] text-danger">{error}</div> : null}
              <button
                type="button"
                onClick={doSend}
                disabled={!canSend || send.isPending}
                className="rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:opacity-40"
              >
                {send.isPending ? t('sendbank.sending') : t('sendbank.send')}
              </button>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2 border-t border-line-soft pt-3">
      <h3 className="font-display text-[14px] font-semibold">{title}</h3>
      {children}
    </section>
  );
}
