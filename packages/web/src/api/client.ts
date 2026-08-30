import type {
  AskResponse,
  LlmKeyStatus,
  Nearby,
  OnePager,
  Overview,
  ScraperFlag,
} from '@deallens/shared';

class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`API ${status}`);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
    ...init,
  });
  const body: unknown = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, body);
  return body as T;
}

export const api = {
  ask: (question: string) =>
    request<AskResponse>('/api/ask', { method: 'POST', body: JSON.stringify({ question }) }),
  nearby: () => request<Nearby>('/api/nearby'),
  onePager: (city: string) => request<OnePager>(`/api/onepager/${encodeURIComponent(city)}`),
  me: () => request<{ email: string | null; isAdmin: boolean }>('/api/auth/me'),
  devLogin: () => request<{ email: string }>('/api/auth/dev-login', { method: 'POST', body: '{}' }),
  overview: () => request<Overview>('/api/admin/overview'),
  updateSource: (id: string) =>
    request<{ started: boolean }>(`/api/admin/sources/${id}/update`, { method: 'POST' }),
  sourcePreview: (id: string, offset = 0) =>
    request<import('../components/SourcePreview').SourcePreviewData>(
      `/api/admin/sources/${id}/preview?limit=100&offset=${offset}`,
    ),
  llmKey: () => request<LlmKeyStatus>('/api/admin/llm-key'),
  rotateLlmKey: (provider: string, apiKey: string, workspaceId?: string) =>
    request<LlmKeyStatus>('/api/admin/llm-key', {
      method: 'POST',
      body: JSON.stringify({ provider, apiKey, workspaceId: workspaceId || undefined }),
    }),
  scraperFlags: () => request<{ flags: ScraperFlag[] }>('/api/admin/scraper-flags'),
  unflag: (clientId: string) =>
    request<{ removed: boolean }>('/api/admin/scraper-flags/unflag', {
      method: 'POST',
      body: JSON.stringify({ clientId }),
    }),
  reload: () => request<{ dealsLoaded: number }>('/api/admin/reload', { method: 'POST' }),
};

export { ApiError };
