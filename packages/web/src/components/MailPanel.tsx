import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError, api } from '../api/client';
import { Panel } from './Panel';

export function MailPanel() {
  const { t } = useTranslation();
  const cfg = useQuery({ queryKey: ['admin', 'mail'], queryFn: api.mailConfig });
  const [editing, setEditing] = useState(false);
  const [address, setAddress] = useState('');
  const [pw, setPw] = useState('');
  const [state, setState] = useState<'idle' | 'saving' | 'invalid'>('idle');

  const save = useMutation({
    mutationFn: () => api.setMailConfig(address, pw),
    onSuccess: () => {
      setState('idle');
      setEditing(false);
      setPw('');
      cfg.refetch();
    },
    onError: (e) => setState(e instanceof ApiError && e.status === 422 ? 'invalid' : 'idle'),
  });

  return (
    <Panel title={t('admin.mail.title')}>
      <div className="flex flex-col gap-3">
        <div className="text-[13px]">
          {cfg.data?.configured ? (
            <span className="text-primary-strong">
              {t('admin.mail.configured')} · <span dir="ltr">{cfg.data.address}</span>
            </span>
          ) : (
            <span className="text-muted">{t('admin.mail.notConfigured')}</span>
          )}
        </div>
        {editing ? (
          <div className="flex flex-col gap-2">
            <input
              dir="ltr"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={t('admin.mail.address')}
              className="rounded-lg border border-line px-3 py-2 text-[13px]"
            />
            <input
              dir="ltr"
              type="password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              placeholder={t('admin.mail.appPassword')}
              className="rounded-lg border border-line px-3 py-2 text-[13px]"
            />
            <div className="text-[11.5px] text-faint">{t('admin.mail.hint')}</div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={save.isPending || address.length < 5 || pw.length < 8}
                onClick={() => {
                  setState('saving');
                  save.mutate();
                }}
                className="rounded-lg bg-primary px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-50"
              >
                {state === 'saving' ? t('admin.mail.saving') : t('admin.mail.save')}
              </button>
              {state === 'invalid' ? (
                <span className="text-[12px] text-danger">{t('admin.mail.invalid')}</span>
              ) : null}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="w-fit rounded-lg border border-line px-3.5 py-1.5 text-[13px] font-medium"
          >
            {t('admin.llm.rotate')}
          </button>
        )}
      </div>
    </Panel>
  );
}
