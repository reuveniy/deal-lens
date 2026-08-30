import { CONTACT_TOPICS, type ContactTopic } from '@deallens/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';

export function ContactPage() {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState<ContactTopic>('general');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // honeypot

  const submit = useMutation({
    mutationFn: () => api.contact({ name, email, topic, message, website }),
  });
  const done = submit.data?.ok === true;

  const canSubmit =
    name.trim().length >= 2 && /.+@.+\..+/.test(email) && message.trim().length >= 10;

  const field =
    'rounded-xl border border-line bg-surface px-4 py-2.5 text-[15px] outline-none focus:border-primary';

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <header className="flex flex-col gap-3">
        <h1 className="font-display text-3xl font-bold text-ink">{t('company.contact.title')}</h1>
        <p className="text-[16px] leading-relaxed text-muted">{t('company.contact.intro')}</p>
      </header>

      {done ? (
        <div className="rounded-xl border border-primary-soft bg-primary-tint px-4 py-4 text-[15px] text-ink">
          {t('company.contact.success')}
        </div>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSubmit) submit.mutate();
          }}
        >
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-muted">{t('company.contact.name')}</span>
            <input
              className={field}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              required
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-muted">{t('company.contact.email')}</span>
            <input
              className={field}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={200}
              required
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-muted">{t('company.contact.topic')}</span>
            <select
              className={field}
              value={topic}
              onChange={(e) => setTopic(e.target.value as ContactTopic)}
            >
              {CONTACT_TOPICS.map((tp) => (
                <option key={tp} value={tp}>
                  {t(`company.contact.topics.${tp}`)}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-muted">
              {t('company.contact.message')}
            </span>
            <textarea
              className={`${field} min-h-32 resize-y`}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={2000}
              required
            />
          </label>

          {/* honeypot — visually hidden, off the tab order; bots that fill it are dropped */}
          <div aria-hidden className="absolute h-0 w-0 overflow-hidden opacity-0">
            <label>
              {t('company.contact.hpLabel')}
              <input
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </label>
          </div>

          {submit.isError ? (
            <div className="rounded-lg border border-danger-line bg-danger-tint px-4 py-3 text-[14px] text-danger">
              {t('company.contact.error')}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={!canSubmit || submit.isPending}
            className="self-start rounded-xl bg-primary px-6 py-3 font-semibold text-white hover:bg-primary-strong disabled:opacity-50"
          >
            {submit.isPending ? t('company.contact.sending') : t('company.contact.submit')}
          </button>
        </form>
      )}

      <div className="flex flex-col gap-1 border-t border-line pt-6 text-[14px] text-muted">
        <div>
          <span className="font-medium text-ink">{t('company.contact.emailLabel')}:</span>{' '}
          {t('company.contact.emailValue')}
        </div>
        <div>
          <span className="font-medium text-ink">{t('company.contact.locationLabel')}:</span>{' '}
          {t('company.contact.locationValue')}
        </div>
        <div className="mt-1 text-[13px] text-faint">{t('company.contact.replyNote')}</div>
      </div>
    </div>
  );
}
