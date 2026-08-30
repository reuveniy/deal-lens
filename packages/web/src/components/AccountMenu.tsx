import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client';
import { GoogleSignInButton } from './GoogleSignInButton';

/**
 * Header account control: a "Sign in with Google" button when signed out (the
 * primary login surface), or the signed-in email + logout. Falls back to the
 * dev-login only when Google isn't configured and dev-login is enabled.
 */
export function AccountMenu() {
  const { t } = useTranslation();
  const me = useQuery({ queryKey: ['me'], queryFn: api.me });
  const devLogin = useMutation({ mutationFn: api.devLogin, onSuccess: () => me.refetch() });
  const logout = useMutation({ mutationFn: api.logout, onSuccess: () => me.refetch() });

  const returnTo =
    typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/';

  if (me.data?.email) {
    return (
      <div className="flex items-center gap-2">
        <span className="hidden text-[12.5px] text-muted sm:inline" dir="ltr">
          {me.data.email}
        </span>
        <button
          type="button"
          onClick={() => logout.mutate()}
          className="rounded-lg border border-line px-3 py-1.5 text-[12.5px] font-medium text-muted"
        >
          {t('auth.logout')}
        </button>
      </div>
    );
  }

  if (me.data && !me.data.googleEnabled && me.data.devLoginEnabled) {
    return (
      <button
        type="button"
        onClick={() => devLogin.mutate()}
        className="rounded-lg border border-line px-3 py-1.5 text-[12.5px] font-medium"
      >
        {t('auth.devLogin')}
      </button>
    );
  }

  // Default: the Google sign-in button. When Google isn't configured the link
  // routes to a graceful "unavailable" redirect, so it's safe to always show.
  return <GoogleSignInButton href={api.googleLoginUrl(returnTo)} />;
}
