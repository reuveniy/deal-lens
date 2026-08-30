import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError, api } from '../../api/client';
import { FlagsTable } from '../../components/FlagsTable';
import { LlmKeyPanel } from '../../components/LlmKeyPanel';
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
  const devLogin = useMutation({
    mutationFn: api.devLogin,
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
          <button
            type="button"
            onClick={() => devLogin.mutate()}
            className="rounded-lg bg-ink px-4 py-2 text-[13px] font-semibold text-white"
          >
            {t('admin.login.devButton')}
          </button>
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

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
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
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title={t('admin.quality.title')} hint={t('admin.quality.hint')}>
          {o.madlanQuality.length === 0 ? (
            <div className="py-2 text-[13px] text-faint">{t('admin.quality.clean')}</div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {o.madlanQuality.map((q) => (
                <div
                  key={q.id}
                  className="flex items-center gap-3 rounded-lg border border-line-soft px-3 py-2"
                >
                  <span className="grow text-[13px]">{q.label}</span>
                  <span className="rounded-full bg-danger-tint px-2.5 py-0.5 font-display text-[13px] font-bold text-danger">
                    {q.count.toLocaleString('he-IL')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel title={t('admin.scraper.title')}>
          <FlagsTable flags={flags.data?.flags ?? []} onUnflag={(id) => unflag.mutate(id)} />
        </Panel>
      </div>

      <SourcePreviewDialog
        sourceId={openSource}
        sourceLabel={o.sources.find((s) => s.id === openSource)?.label ?? null}
        onClose={() => setOpenSource(null)}
        fetchPreview={api.sourcePreview}
      />
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen items-center justify-center">{children}</div>;
}
