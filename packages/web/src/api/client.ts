import type {
  AskResponse,
  Bank,
  BrokerCompsResult,
  ComparisonInput,
  ComparisonResult,
  ContactInput,
  ContactResult,
  DealDuelInput,
  DealDuelResult,
  DelegationStatus,
  EquityRadarInput,
  EquityRadarResult,
  FairDealInput,
  FairDealResult,
  FlipScreenerInput,
  FlipScreenerResult,
  ListingInput,
  ListingResult,
  LlmKeyStatus,
  MortgageApplication,
  MortgageInput,
  MortgageResult,
  Nearby,
  NegotiationResult,
  OnePager,
  Overview,
  PricingInput,
  PricingResult,
  Pulse,
  QueryResult,
  QuerySpec,
  RealityInput,
  RealityResult,
  RefinanceInput,
  RefinanceRadarResult,
  RenovationInput,
  RenovationResult,
  RequirementResult,
  RetrospectiveInput,
  RetrospectiveResult,
  SafeRoomPremium,
  ScraperFlag,
  SendResult,
  TutorAnswer,
  TutorQuestion,
  WorkbenchClientInput,
  WorkbenchResult,
} from '@deallens/shared';
import i18n from '../i18n';

class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`API ${status}`);
  }
}

const withLocale = (url: string): string =>
  `${url}${url.includes('?') ? '&' : '?'}locale=${i18n.language}`;

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const isForm = typeof FormData !== 'undefined' && init?.body instanceof FormData;
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: init?.body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
    ...init,
  });
  const body: unknown = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, body);
  return body as T;
}

export const api = {
  /** Live market-pulse numbers from the store (company home strip). */
  pulse: () => request<Pulse>('/api/pulse'),
  /** Submit the contact form to the JSON inbox on the volume. */
  contact: (input: ContactInput) =>
    request<ContactResult>('/api/contact', { method: 'POST', body: JSON.stringify(input) }),
  ask: (question: string) =>
    request<AskResponse>(withLocale('/api/ask'), {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),
  nearby: () => request<Nearby>(withLocale('/api/nearby')),
  cities: () => request<{ cities: { value: string; label: string }[] }>(withLocale('/api/cities')),
  query: (spec: QuerySpec) =>
    request<QueryResult>(withLocale('/api/query'), { method: 'POST', body: JSON.stringify(spec) }),
  onePager: (city: string) =>
    request<OnePager>(withLocale(`/api/onepager/${encodeURIComponent(city)}`)),
  mortgage: (input: MortgageInput) =>
    request<MortgageResult>(withLocale('/api/mortgage'), {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  negotiation: (input: FairDealInput) =>
    request<NegotiationResult>(withLocale('/api/negotiation'), {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  fairDeal: (input: FairDealInput) =>
    request<FairDealResult>(withLocale('/api/fairdeal'), {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  pricing: (input: PricingInput) =>
    request<PricingResult>(withLocale('/api/sell/pricing'), {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  retrospective: (input: RetrospectiveInput) =>
    request<RetrospectiveResult>(withLocale('/api/sell/retrospective'), {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  renovation: (input: RenovationInput) =>
    request<RenovationResult>(withLocale('/api/sell/renovation'), {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  safeRoomCities: () =>
    request<{ cities: { value: string; label: string }[] }>(withLocale('/api/safe-room-cities')),
  safeRoomPremium: (city?: string) =>
    request<SafeRoomPremium>(
      withLocale(`/api/safe-room-premium${city ? `?city=${encodeURIComponent(city)}` : ''}`),
    ),
  dealSchools: (dealId: string) =>
    request<{
      located: boolean;
      city: string | null;
      street: string | null;
      nearest: import('@deallens/shared').NearestSchools | null;
    }>(`/api/deal/${encodeURIComponent(dealId)}/schools`),
  me: () =>
    request<{
      email: string | null;
      isAdmin: boolean;
      googleEnabled: boolean;
      devLoginEnabled: boolean;
    }>('/api/auth/me'),
  devLogin: () => request<{ email: string }>('/api/auth/dev-login', { method: 'POST', body: '{}' }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST', body: '{}' }),
  googleOAuthConfig: () =>
    request<{
      configured: boolean;
      clientIdLast4: string | null;
      hasSecret: boolean;
      updatedAt: string | null;
      source: 'admin' | 'env' | 'none';
    }>('/api/admin/google-oauth'),
  setGoogleOAuth: (clientId: string, clientSecret: string) =>
    request<{ configured: boolean }>('/api/admin/google-oauth', {
      method: 'POST',
      body: JSON.stringify({ clientId, clientSecret }),
    }),
  clearGoogleOAuth: () =>
    request<{ configured: boolean }>('/api/admin/google-oauth', { method: 'DELETE' }),
  /** Full-page redirect target that starts the Google OAuth flow. */
  googleLoginUrl: (returnTo: string) =>
    `/api/auth/google/start?returnTo=${encodeURIComponent(returnTo)}`,
  overview: () => request<Overview>('/api/admin/overview'),
  updateSource: (id: string) =>
    request<{ started: boolean }>(`/api/admin/sources/${id}/update`, { method: 'POST' }),
  sourcePreview: (id: string, offset = 0, search = '') =>
    request<import('../components/SourcePreview').SourcePreviewData>(
      withLocale(
        `/api/admin/sources/${id}/preview?limit=100&offset=${offset}&search=${encodeURIComponent(search)}`,
      ),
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
  mailConfig: () => request<{ configured: boolean; address: string | null }>('/api/admin/mail'),
  setMailConfig: (address: string, appPassword: string) =>
    request<{ configured: boolean; address: string | null }>('/api/admin/mail', {
      method: 'POST',
      body: JSON.stringify({ address, appPassword }),
    }),
  banks: () => request<{ banks: Bank[] }>('/api/banks'),
  delegation: () => request<DelegationStatus>('/api/mortgage/delegation'),
  validateDelegation: () =>
    request<{ granted: boolean; validated?: boolean }>('/api/mortgage/delegation/validate', {
      method: 'POST',
    }),
  uploadDocument: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<{ uploaded: number }>('/api/mortgage/documents', { method: 'POST', body: fd });
  },
  compare: (input: ComparisonInput) =>
    request<ComparisonResult>(withLocale('/api/compare'), {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  duel: (input: DealDuelInput) =>
    request<DealDuelResult>(withLocale('/api/duel'), {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  tutorQuestion: () =>
    request<{ question: TutorQuestion | null }>(withLocale('/api/tutor/question')),
  tutorGrade: (guess: number, actual: number) =>
    request<TutorAnswer>('/api/tutor/grade', {
      method: 'POST',
      body: JSON.stringify({ guess, actual }),
    }),
  requirements: (text: string) =>
    request<RequirementResult>(withLocale('/api/requirements'), {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
  reality: (input: RealityInput) =>
    request<RealityResult>(withLocale('/api/reality'), {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  sendToBanks: (app: MortgageApplication) =>
    request<SendResult>('/api/mortgage/send', { method: 'POST', body: JSON.stringify(app) }),
  advisorClients: () => request<{ clients: WorkbenchClientInput[] }>('/api/advisors/clients'),
  refinance: (input: RefinanceInput) =>
    request<RefinanceRadarResult>(withLocale('/api/advisors/refinance'), {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  workbench: (clients: WorkbenchClientInput[]) =>
    request<WorkbenchResult>(withLocale('/api/advisors/workbench'), {
      method: 'POST',
      body: JSON.stringify({ clients }),
    }),
  brokerComps: (description: string) =>
    request<BrokerCompsResult>(withLocale('/api/brokers/comps'), {
      method: 'POST',
      body: JSON.stringify({ description }),
    }),
  listing: (input: ListingInput) =>
    request<ListingResult>(withLocale('/api/brokers/listing'), {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  screener: (input: FlipScreenerInput) =>
    request<FlipScreenerResult>(withLocale('/api/invest/screener'), {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  equity: (input: EquityRadarInput) =>
    request<EquityRadarResult>(withLocale('/api/invest/equity'), {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};

export { ApiError };
