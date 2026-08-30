import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError, api } from '../api/client';
import { Panel } from './Panel';

/**
 * Admin card for the contact-form recipient address. The recipient is not a
 * secret, so the current value is shown in full and prefilled for editing.
 * Actually delivering the email also needs the platform Gmail sender (MailPanel)
 * to be configured — surfaced here as a hint when it is not.
 */
export function ContactPanel() {
  const { t } = useTranslation();
  const cfg = useQuery({ queryKey: ['admin', 'contact-email'], queryFn: api.contactEmail });
  const [editing, setEditing] = useState(false);
  const [recipient, setRecipient] = useState('');
  const [invalid, setInvalid] = useState(false);

  const save = useMutation({
    mutationFn: () => api.setContactEmail(recipient.trim()),
    onSuccess: () => {
      setInvalid(false);
      setEditing(false);
      cfg.refetch();
    },
    onError: (e) => setInvalid(e instanceof ApiError && e.status === 400),
  });

  const startEdit = () => {
    setRecipient(cfg.data?.recipient ?? '');
    setInvalid(false);
    setEditing(true);
  };

  return (
    <Panel title={t('admin.contact.title')} hint={t('admin.contact.hint')}>
      <div className="flex flex-col gap-3">
        <div className="text-[13px]">
          <span className="text-muted">{t('admin.contact.current')} · </span>
          <span dir="ltr" className="font-medium text-primary-strong">
            {cfg.data?.recipient ?? '—'}
          </span>
        </div>
        {cfg.data && !cfg.data.mailConfigured ? (
          <div className="text-[12px] text-danger">{t('admin.contact.mailMissing')}</div>
        ) : null}
        {editing ? (
          <div className="flex flex-col gap-2">
            <input
              dir="ltr"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder={t('admin.contact.placeholder')}
              className="rounded-lg border border-line px-3 py-2 text-[13px]"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={save.isPending || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(recipient.trim())}
                onClick={() => save.mutate()}
                className="rounded-lg bg-primary px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-50"
              >
                {save.isPending ? t('admin.contact.saving') : t('admin.contact.save')}
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-lg border border-line px-3.5 py-2 text-[13px] font-medium"
              >
                {t('admin.contact.cancel')}
              </button>
              {invalid ? (
                <span className="text-[12px] text-danger">{t('admin.contact.invalid')}</span>
              ) : null}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={startEdit}
            className="w-fit rounded-lg border border-line px-3.5 py-1.5 text-[13px] font-medium"
          >
            {t('admin.contact.change')}
          </button>
        )}
      </div>
    </Panel>
  );
}
