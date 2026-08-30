import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client';
import { Panel } from './Panel';

/** Admin card: set/rotate the Google OIDC client id + secret at runtime. */
export function GoogleOAuthPanel() {
  const { t } = useTranslation();
  const cfg = useQuery({ queryKey: ['admin', 'google-oauth'], queryFn: api.googleOAuthConfig });
  const [editing, setEditing] = useState(false);
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');

  const save = useMutation({
    mutationFn: () => api.setGoogleOAuth(clientId, clientSecret),
    onSuccess: () => {
      setEditing(false);
      setClientId('');
      setClientSecret('');
      cfg.refetch();
    },
  });
  const clear = useMutation({
    mutationFn: () => api.clearGoogleOAuth(),
    onSuccess: () => cfg.refetch(),
  });

  const data = cfg.data;
  return (
    <Panel title={t('admin.google.title')} hint={t('admin.google.hint')}>
      <div className="flex flex-col gap-3">
        <div className="text-[13px]">
          {data?.configured ? (
            <span className="text-primary-strong">
              {t('admin.google.configured')} · <span dir="ltr">…{data.clientIdLast4}</span>
              <span className="text-faint"> ({t(`admin.google.source.${data.source}`)})</span>
            </span>
          ) : (
            <span className="text-muted">{t('admin.google.notConfigured')}</span>
          )}
        </div>
        {editing ? (
          <div className="flex flex-col gap-2">
            <input
              dir="ltr"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              placeholder={t('admin.google.clientId')}
              className="rounded-lg border border-line px-3 py-2 text-[13px]"
            />
            <input
              dir="ltr"
              type="password"
              value={clientSecret}
              onChange={(e) => setClientSecret(e.target.value)}
              placeholder={t('admin.google.clientSecret')}
              className="rounded-lg border border-line px-3 py-2 text-[13px]"
            />
            <div className="text-[11.5px] text-faint">{t('admin.google.redirectHint')}</div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={
                  save.isPending || clientId.trim().length < 8 || clientSecret.trim().length < 8
                }
                onClick={() => save.mutate()}
                className="rounded-lg bg-primary px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-50"
              >
                {save.isPending ? t('admin.google.saving') : t('admin.google.save')}
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="text-[12px] text-muted"
              >
                {t('common.close')}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="w-fit rounded-lg border border-line px-3.5 py-1.5 text-[13px] font-medium"
            >
              {data?.configured ? t('admin.google.rotate') : t('admin.google.set')}
            </button>
            {data?.configured ? (
              <button
                type="button"
                onClick={() => clear.mutate()}
                className="text-[12px] text-danger"
              >
                {t('admin.google.clear')}
              </button>
            ) : null}
          </div>
        )}
      </div>
    </Panel>
  );
}
