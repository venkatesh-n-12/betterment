import {
  AdminFeedbackInsight,
  AlertSettings,
  ApiKeysStatus,
  AuthUser,
  DatasetUploadRecord,
  LiveQuoteItem,
  LossAlertItem,
  NewsArticle,
  PersonalizedTradePlan,
  PortfolioSnapshot,
  Region,
  TradeRecommendation,
  UserFinancialProfile,
  UserRole,
} from '../types';

const TOKEN_STORAGE_KEY = 'betterment_auth_token';

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null) {
  try {
    if (!token) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    } else {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    }
  } catch {
    // Ignore storage errors
  }
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
  financialProfile: UserFinancialProfile | null;
}

export async function apiSignUp(payload: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  region?: Region;
}): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function apiSignIn(payload: {
  email: string;
  password: string;
  role: UserRole;
}): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/api/auth/signin', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function apiGetMe(): Promise<{
  user: AuthUser;
  financialProfile: UserFinancialProfile | null;
}> {
  return apiFetch('/api/auth/me');
}

export async function apiSaveProfile(
  profile: UserFinancialProfile
): Promise<{ profile: UserFinancialProfile }> {
  return apiFetch<{ profile: UserFinancialProfile }>('/api/profile', {
    method: 'PUT',
    body: JSON.stringify(profile),
  });
}

export async function apiGetTradePlan(region: Region): Promise<PersonalizedTradePlan> {
  return apiFetch<PersonalizedTradePlan>(`/api/trades/recommendations?region=${region}`);
}

export async function apiExecuteTrades(
  region: Region,
  trades: Array<
    Pick<
      TradeRecommendation,
      'symbol' | 'name' | 'side' | 'quantity' | 'price' | 'rationale' | 'goalTag' | 'assetClass'
    >
  >
) {
  return apiFetch<{ executedCount: number; orders: unknown[] }>('/api/trades/execute', {
    method: 'POST',
    body: JSON.stringify({ region, trades }),
  });
}

export async function apiGetPortfolio(region: Region): Promise<PortfolioSnapshot> {
  return apiFetch<PortfolioSnapshot>(`/api/portfolio?region=${region}`);
}

export async function apiGetQuotes(
  symbols: string[]
): Promise<{
  quotes: LiveQuoteItem[];
  websocket: { configured: boolean; connected: boolean; subscribedCount: number; maxSymbols: number };
  serverTime: string;
}> {
  const query = encodeURIComponent(symbols.join(','));
  return apiFetch(`/api/quotes?symbols=${query}`);
}

export async function apiGetAlerts(): Promise<{
  alerts: LossAlertItem[];
  settings: AlertSettings;
}> {
  return apiFetch('/api/alerts');
}

export async function apiSaveAlertSettings(
  settings: Partial<AlertSettings>
): Promise<{ settings: AlertSettings }> {
  return apiFetch('/api/alerts/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
}

export async function apiMarkAlertsRead(): Promise<{ ok: boolean }> {
  return apiFetch('/api/alerts/read-all', { method: 'POST' });
}

export async function apiCheckLossAlerts(): Promise<{
  created: number;
  alerts: LossAlertItem[];
}> {
  return apiFetch('/api/alerts/check', { method: 'POST' });
}

export async function apiGetVapidPublicKey(): Promise<{
  publicKey: string | null;
  webPushAvailable: boolean;
}> {
  return apiFetch('/api/alerts/vapid-public-key');
}

export async function apiSubscribePush(subscription: PushSubscriptionJSON): Promise<{ ok: boolean }> {
  return apiFetch('/api/alerts/push/subscribe', {
    method: 'POST',
    body: JSON.stringify({ subscription }),
  });
}

export async function apiGetNews(
  region: Region,
  forceRefresh = false
): Promise<{ provider: string; articles: NewsArticle[]; error?: string }> {
  return apiFetch<{ provider: string; articles: NewsArticle[]; error?: string }>(
    `/api/news?region=${region}${forceRefresh ? '&refresh=true' : ''}`
  );
}

export async function apiAnalyzeNews(
  article: NewsArticle,
  region: Region
): Promise<{
  provider: string;
  portfolioEffect: string;
  actionableAdvice: string;
  affectedTickers: string[];
}> {
  return apiFetch('/api/ai/analyze-news', {
    method: 'POST',
    body: JSON.stringify({ article, region }),
  });
}

export async function apiAiChat(
  question: string,
  region: Region,
  history: Array<{ sender: 'user' | 'ai'; text: string }> = [],
  news: Array<{ source: string; headline: string; summary: string }> = []
): Promise<{
  text: string;
  tickers: string[];
  provider: string;
  model?: string | null;
  isFallback?: boolean;
  errorType?: string | null;
  errorMessage?: string | null;
}> {
  return apiFetch('/api/ai/chat', {
    method: 'POST',
    body: JSON.stringify({ question, region, history, news }),
  });
}

export async function apiGetFeedback(): Promise<{ feedback: AdminFeedbackInsight[] }> {
  return apiFetch<{ feedback: AdminFeedbackInsight[] }>('/api/feedback');
}

export async function apiGetAdminOverview(): Promise<{
  totalClients: number;
  datasets: DatasetUploadRecord[];
  feedback: AdminFeedbackInsight[];
  apiKeysStatus: ApiKeysStatus;
}> {
  return apiFetch('/api/admin/overview');
}

export async function apiPublishDataset(
  record: DatasetUploadRecord,
  insights: AdminFeedbackInsight[]
): Promise<{ feedback: AdminFeedbackInsight[]; datasets: DatasetUploadRecord[] }> {
  return apiFetch('/api/admin/publish', {
    method: 'POST',
    body: JSON.stringify({ record, insights }),
  });
}

export async function apiDeleteFeedback(
  id: string
): Promise<{ feedback: AdminFeedbackInsight[] }> {
  return apiFetch(`/api/admin/feedback/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function apiGetApiKeysStatus(): Promise<ApiKeysStatus> {
  return apiFetch<ApiKeysStatus>('/api/settings/api-keys');
}

export async function apiUpdateApiKeys(payload: {
  NEWSDATA_API_KEY?: string;
  GEMINI_API_KEY?: string;
  OPENAI_API_KEY?: string;
  NEWS_API_KEY?: string;
  MARKET_DATA_API_KEY?: string;
  MARKET_DATA_PROVIDER?: string;
}): Promise<ApiKeysStatus> {
  return apiFetch<ApiKeysStatus>('/api/settings/api-keys', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}
