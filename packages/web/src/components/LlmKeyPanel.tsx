import type { LlmKeyStatus } from '@deallens/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Panel } from './Panel';

interface LlmKeyPanelProps {
  status: LlmKeyStatus;
  onRotate: (
    provider: string,
    apiKey: string,
    workspaceId?: string,
  ) => Promise<'ok' | 'invalid' | 'workspace_required'>;
}

export function LlmKeyPanel({ status, onRotate }: LlmKeyPanelProps) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [provider, setProvider] = useState(status.provider ?? 'anthropic');
  const [apiKey, setApiKey] = useState('');
  const [workspaceId, setWorkspaceId] = useState('');
  const [state, setState] = useState<
    'idle' | 'saving' | 'invalid' | 'workspace_required' | 'saved'
  >('idle');

  const submit = async () => {
    setState('saving');
    const result = await onRotate(provider, apiKey, workspaceId);
    setState(result === 'ok' ? 'saved' : result);
    if (result === 'ok') {
      setEditing(false);
      setApiKey('');
      setWorkspaceId('');
    }
  };

  return (
    <Panel title={t('admin.llm.title')}>
      <div className="flex flex-col gap-3">
        {status.provider ? (
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            <span className="rounded-full bg-primary-tint px-2.5 py-1 font-semibold text-primary-strong">
              {status.provider}
            </span>
            {status.keyKind ? (
              <span className="rounded-full bg-secondary-tint px-2.5 py-1 font-medium text-secondary">
                {status.keyKind === 'subscription'
                  ? t('admin.llm.kindSubscription')
                  : t('admin.llm.kindApi')}
              </span>
            ) : null}
            <span className="text-muted" dir="ltr">
              •••• {status.keyLast4}
            </span>
            {status.validatedAt ? (
              <span className="text-faint">
                {t('admin.llm.validatedAt')}{' '}
                {new Intl.DateTimeFormat('he-IL', { hour: '2-digit', minute: '2-digit' }).format(
                  new Date(status.validatedAt),
                )}
              </span>
            ) : null}
          </div>
        ) : (
          <div className="text-[13px] text-muted">{t('admin.llm.noKey')}</div>
        )}

        {editing ? (
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              {(['anthropic', 'openai'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setProvider(p)}
                  className={`rounded-full border px-3 py-1 text-[13px] ${
                    provider === p
                      ? 'border-primary bg-primary-tint font-semibold text-primary-strong'
                      : 'border-line text-muted'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <input
              type="password"
              dir="ltr"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={t('admin.llm.apiKey')}
              className="rounded-lg border border-line px-3 py-2 text-[13px]"
            />
            {provider === 'anthropic' ? (
              <>
                <input
                  dir="ltr"
                  value={workspaceId}
                  onChange={(e) => setWorkspaceId(e.target.value)}
                  placeholder={t('admin.llm.workspaceId')}
                  className={`rounded-lg border px-3 py-2 text-[13px] ${
                    state === 'workspace_required' ? 'border-danger' : 'border-line'
                  }`}
                />
                <div className="text-[11.5px] leading-relaxed text-faint">
                  {t('admin.llm.keyHint')}
                </div>
              </>
            ) : null}
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={state === 'saving' || apiKey.length < 8}
                onClick={submit}
                className="rounded-lg bg-primary px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-50"
              >
                {state === 'saving' ? t('admin.llm.saving') : t('admin.llm.save')}
              </button>
              {state === 'invalid' ? (
                <span className="text-[12px] text-danger">{t('admin.llm.invalid')}</span>
              ) : null}
              {state === 'workspace_required' ? (
                <span className="text-[12px] text-danger">{t('admin.llm.workspaceRequired')}</span>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded-lg border border-line px-3.5 py-1.5 text-[13px] font-medium"
            >
              {t('admin.llm.rotate')}
            </button>
            {state === 'saved' ? (
              <span className="text-[12px] text-primary-strong">{t('admin.llm.saved')}</span>
            ) : null}
          </div>
        )}
      </div>
    </Panel>
  );
}
