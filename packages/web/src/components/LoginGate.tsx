import * as Dialog from '@radix-ui/react-dialog';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client';
import { GoogleSignInButton } from './GoogleSignInButton';

/**
 * Blocks a premium action behind sign-in. Google is the primary path; when
 * Google OAuth is not configured (local dev) the opt-in dev-login is offered
 * instead, and when neither is available the gate says so honestly.
 */
export function LoginGate({
  open,
  onClose,
  returnTo,
  googleEnabled,
  devLoginEnabled,
  onDevLogin,
  failed,
}: {
  open: boolean;
  onClose: () => void;
  returnTo: string;
  googleEnabled: boolean;
  devLoginEnabled: boolean;
  onDevLogin: () => void;
  failed?: boolean;
}) {
  const { t } = useTranslation();
  const { i18n } = useTranslation();
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/40" />
        <Dialog.Content
          dir={i18n.dir()}
          className="fixed inset-x-4 top-[20vh] z-50 mx-auto flex max-w-md flex-col gap-4 rounded-xl border border-line bg-surface p-6 shadow-2xl focus:outline-none"
        >
          <Dialog.Title className="font-display text-[18px] font-semibold">
            {t('auth.loginRequired')}
          </Dialog.Title>
          <Dialog.Description className="text-[14px] leading-relaxed text-muted">
            {t('auth.loginToSend')}
          </Dialog.Description>
          {failed ? <div className="text-[13px] text-danger">{t('auth.loginFailed')}</div> : null}

          <div className="flex flex-col gap-2">
            {googleEnabled ? (
              <GoogleSignInButton href={api.googleLoginUrl(returnTo)} />
            ) : devLoginEnabled ? (
              <button
                type="button"
                onClick={onDevLogin}
                className="rounded-xl border border-line bg-white px-5 py-2.5 text-[14px] font-medium text-ink"
              >
                {t('auth.devLogin')}
              </button>
            ) : (
              <div className="rounded-lg border border-premium-line bg-premium-tint px-3 py-2 text-[13px] text-premium">
                {t('auth.notConfigured')}
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-5 py-2 text-[13px] text-muted"
            >
              {t('auth.cancel')}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
