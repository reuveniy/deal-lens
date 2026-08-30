import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError, api } from '../../api/client';
import { ContactPanel } from '../../components/ContactPanel';
import { FlagsTable } from '../../components/FlagsTable';
import { GoogleOAuthPanel } from '../../components/GoogleOAuthPanel';
import { GoogleSignInButton } from '../../components/GoogleSignInButton';
import { LlmKeyPanel } from '../../components/LlmKeyPanel';
import { MailPanel } from '../../components/MailPanel';
import { Panel } from '../../components/Panel';
import { SourcePreviewDialog } from '../../components/SourcePreviewDialog';
import { SourceRow } from '../../components/SourceRow';
import { StatTile } from '../../components/StatTile';

export function AdminPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();

  const [openSource, setOpenSource] = useState<string | null>(null);
  const me = useQuery({ queryKey: ['me'], queryFn: api.me });
  const overview = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: api.overview,
    enabled: me.data?.isAdmin === true,
    refetchInterval: (q) => (q.state.data?.recompute.state === 'running' ? 2000 : 15000),
  });
  const flags = useQuery({
    queryKey: ['admin', 'flags'],
    queryFn: api.scraperFlags,
    enabled: me.data?.isAdmin === true,
  });
  const llmKey = useQuery({
    queryKey: ['admin', 'llmKey'],
    queryFn: api.llmKey,
    enabled: me.data?.isAdmin === true,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin'] });
  };
  const updateSource = useMutation({ mutationFn: api.updateSource, onSettled: invalidate });
  const unflag = useMutation({ mutationFn: api.unflag, onSettled: invalidate });
  const logout = useMutation({
    mutationFn: api.logout,
    onSettled: () => qc.invalidateQueries(),
  });

  if (me.isLoading) return <Centered>{t('common.loading')}</Centered>;

  if (!me.data?.isAdmin) {
    return (
      <Centered>
        <div className="flex max-w-sm flex-col items-center gap-3 rounded-xl border border-line bg-surface p-8 text-center">
          <h1 className="font-display text-xl font-bold">{t('admin.login.title')}</h1>
          <p className="text-[13px] text-muted">
            {me.data?.email ? t('admin.login.notAdmin') : t('admin.login.body')}
          </p>
          {/* Admin always requires a Google sign-in with an allowlisted email —
              even in dev. The dev-login never grants admin. */}
          <GoogleSignInButton href={api.googleLoginUrl('/admin')} />
          {me.data?.email ? (
            <button
              type="button"
              onClick={() => logout.mutate()}
              className="text-[12px] text-muted underline"
            >
              {t('auth.logout')} ({me.data.email})
            </button>
          ) : null}
        </div>
      </Centered>
    );
  }

  if (overview.isLoading || !overview.data) return <Centered>{t('common.loading')}</Centered>;
  if (overview.isError) return <Centered>{t('common.error')}</Centered>;

  const o = overview.data;
  const recompute = o.recompute;
  const recomputeLabel =
    recompute.state === 'ok'
      ? t('admin.sources.recomputeOk')
      : recompute.state === 'failed'
        ? t('admin.sources.recomputeFailed')
        : recompute.state === 'running'
          ? recompute.phase === 'downloading'
            ? t('admin.sources.phaseDownloading')
            : t('admin.sources.phaseRecomputing')
          : t('admin.sources.recomputeIdle');

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4 px-6 py-6">
      <h1 className="font-display text-2xl font-bold">{t('admin.title')}</h1>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        <StatTile
          label={t('admin.tiles.deals')}
          value={o.store.dealsLoaded.toLocaleString('he-IL')}
        />
        <StatTile label={t('admin.tiles.cities')} value={String(o.store.cities.length)} />
        <StatTile
          label={t('admin.tiles.requests')}
          value={o.requestsToday.toLocaleString('he-IL')}
        />
        <StatTile
          label={t('admin.tiles.llmCost')}
          value={`$${o.llm.costTodayUsd.toFixed(2)}`}
          note={o.llm.provider ?? undefined}
          tone="good"
        />
        <StatTile
          label={t('admin.tiles.llmCalls')}
          value={o.llm.calls.toLocaleString('he-IL')}
          note={t('admin.tiles.llmCallsNote', { burst: o.llm.burstAvailable })}
          tone={o.llm.burstAvailable === 0 ? 'danger' : 'default'}
        />
        <StatTile
          label={t('admin.tiles.llmTokens')}
          value={(o.llm.tokensIn + o.llm.tokensOut).toLocaleString('he-IL')}
          note={t('admin.tiles.llmTokensNote', {
            in: o.llm.tokensIn.toLocaleString('he-IL'),
            out: o.llm.tokensOut.toLocaleString('he-IL'),
          })}
        />
        <StatTile
          label={t('admin.tiles.flags')}
          value={String(o.scraperFlags)}
          tone={o.scraperFlags > 0 ? 'danger' : 'default'}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title={t('admin.sources.title')} hint={t('admin.sources.hint')}>
          <div className="flex flex-col gap-2">
            {o.sources.map((s) => (
              <SourceRow
                key={s.id}
                source={s}
                busy={recompute.state === 'running'}
                open={openSource === s.id}
                quality={s.id === 'madlan' ? o.madlanQuality : undefined}
                onUpdate={(id) => updateSource.mutate(id)}
                onToggle={(id) => setOpenSource(openSource === id ? null : id)}
              />
            ))}
            <div
              className={`text-[11.5px] ${recompute.state === 'failed' ? 'text-danger' : 'text-primary-strong'}`}
            >
              {t('admin.sources.lastRecompute')}: {recomputeLabel}
              {recompute.finishedAt
                ? ` · ${new Intl.DateTimeFormat('he-IL', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  }).format(new Date(recompute.finishedAt))}`
                : ''}
              {recompute.error ? ` · ${recompute.error}` : ''}
            </div>
            <div className="text-[11.5px] text-faint">{t('admin.sources.memoryNote')}</div>
            <div className="text-[11.5px] text-faint">{t('admin.sources.dealsNote')}</div>
            <div className="text-[11.5px] text-faint">{t('admin.sources.swapNote')}</div>
          </div>
        </Panel>

        {/* Settings column: keys & credentials, one card each (extensible). */}
        <div className="flex flex-col gap-4">
          <div className="flex items-baseline gap-2">
            <h2 className="font-display text-[15px] font-semibold">{t('admin.settings.title')}</h2>
            <span className="text-[11.5px] text-faint">{t('admin.settings.hint')}</span>
          </div>
          <LlmKeyPanel
            status={
              llmKey.data ?? {
                provider: o.llm.provider,
                keyLast4: o.llm.keyLast4,
                validatedAt: o.llm.validatedAt,
                valid: null,
                keyKind: null,
                workspaceId: null,
              }
            }
            onRotate={async (provider, apiKey, workspaceId) => {
              try {
                await api.rotateLlmKey(provider, apiKey, workspaceId);
                invalidate();
                return 'ok';
              } catch (err) {
                if (err instanceof ApiError && err.status === 422) {
                  const body = err.body as { status?: { failureReason?: string } } | null;
                  return body?.status?.failureReason === 'workspace_required'
                    ? 'workspace_required'
                    : 'invalid';
                }
                throw err;
              }
            }}
          />
          <MailPanel />
          <ContactPanel />
          <GoogleOAuthPanel />
        </div>
      </div>

      <Panel title={t('admin.scraper.title')}>
        <FlagsTable flags={flags.data?.flags ?? []} onUnflag={(id) => unflag.mutate(id)} />
      </Panel>

      <SourcePreviewDialog
        sourceId={openSource}
        sourceLabel={
          openSource
            ? t(
                `admin.sources.labels.${openSource}`,
                o.sources.find((s) => s.id === openSource)?.label ?? '',
              )
            : null
        }
        onClose={() => setOpenSource(null)}
        fetchPreview={api.sourcePreview}
      />
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen items-center justify-center">{children}</div>;
}
