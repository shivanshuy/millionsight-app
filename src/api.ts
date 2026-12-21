const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8080";
const TOKEN_KEY = "ms_token";

function token() {
  return sessionStorage.getItem(TOKEN_KEY) || "";
}

export function setSessionToken(value: string) {
  sessionStorage.setItem(TOKEN_KEY, value);
  localStorage.removeItem(TOKEN_KEY);
}

export function clearSessionToken() {
  sessionStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
}

export function hasSessionToken() {
  localStorage.removeItem(TOKEN_KEY);
  return !!sessionStorage.getItem(TOKEN_KEY);
}

function errorMessage(text: string, fallback: string) {
  try {
    const parsed = JSON.parse(text) as { detail?: unknown };
    if (typeof parsed.detail === "string") return parsed.detail;
    if (parsed.detail) return JSON.stringify(parsed.detail);
  } catch {
    /* keep raw */
  }
  return text || fallback;
}

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  const t = token();
  if (t) headers.set("Authorization", `Bearer ${t}`);
  const res = await fetch(`${API}${path}`, { ...init, headers });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(errorMessage(text, res.statusText));
  }
  return res.json() as Promise<T>;
}

export type DateRange = { date_from?: string; date_to?: string };

function qs(range?: DateRange) {
  const params = new URLSearchParams();
  if (range?.date_from) params.set("date_from", range.date_from);
  if (range?.date_to) params.set("date_to", range.date_to);
  const text = params.toString();
  return text ? `?${text}` : "";
}

export type LogQuery = DateRange & {
  offer_id?: number | "";
  affiliate_id?: number | "";
  country?: string;
  device?: string;
  status?: string;
  ok?: number | "";
  q?: string;
  limit?: number;
  offset?: number;
};

function logQs(query: LogQuery) {
  const params = new URLSearchParams();
  if (query.date_from) params.set("date_from", query.date_from);
  if (query.date_to) params.set("date_to", query.date_to);
  if (query.offer_id) params.set("offer_id", String(query.offer_id));
  if (query.affiliate_id) params.set("affiliate_id", String(query.affiliate_id));
  if (query.country) params.set("country", query.country);
  if (query.device) params.set("device", query.device);
  if (query.status) params.set("status", query.status);
  if (query.ok === 0 || query.ok === 1) params.set("ok", String(query.ok));
  if (query.q) params.set("q", query.q);
  if (query.limit != null) params.set("limit", String(query.limit));
  if (query.offset != null) params.set("offset", String(query.offset));
  const text = params.toString();
  return text ? `?${text}` : "";
}

export async function downloadCsv(path: string, filename: string) {
  const headers = new Headers();
  const t = token();
  if (t) headers.set("Authorization", `Bearer ${t}`);
  const res = await fetch(`${API}${path}`, { headers });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(errorMessage(text, res.statusText));
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export const api = {
  base: API,
  demoLanding: `${API}/demo/landing`,
  login: (identifier: string, password: string) =>
    req<AuthSession>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password }),
    }),
  register: (body: { name: string; email: string; password: string }) =>
    req<RegisterResult>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  logout: () => req<{ ok: boolean }>("/api/auth/logout", { method: "POST" }),
  me: () => req<UserAccount>("/api/auth/me"),
  changePassword: (current_password: string, new_password: string) =>
    req<AuthSession>("/api/auth/password", {
      method: "POST",
      body: JSON.stringify({ current_password, new_password }),
    }),
  users: () => req<UserAccount[]>("/api/users"),
  approveUser: (id: number) => req<UserAccount>(`/api/users/${id}/approve`, { method: "POST" }),
  disableUser: (id: number) => req<UserAccount>(`/api/users/${id}/disable`, { method: "POST" }),
  changeRole: (id: number, role: string) =>
    req<UserAccount>(`/api/users/${id}/role`, { method: "POST", body: JSON.stringify({ role }) }),
  issueResetLink: (id: number) =>
    req<{ reset_url: string; expires_at: string }>(`/api/users/${id}/reset-link`, { method: "POST" }),
  forgotPassword: (email: string) =>
    req<{ ok: boolean; message: string }>("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  resetPassword: (token: string, new_password: string) =>
    req<{ ok: boolean; message: string }>("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, new_password }),
    }),
  summary: (range?: DateRange) => req<Summary>(`/api/stats/summary${qs(range)}`),
  stats: (range?: DateRange) => req<StatsRow[]>(`/api/stats${qs(range)}`),
  clicks: (range?: DateRange) => req<ClickRow[]>(`/api/clicks${qs(range)}`),
  conversions: (range?: DateRange) => req<ConversionRow[]>(`/api/conversions${qs(range)}`),
  clickPage: (params: LogQuery) => req<ClickPage>(`/api/clicks/page${logQs(params)}`),
  conversionPage: (params: LogQuery) => req<ConversionPage>(`/api/conversions/page${logQs(params)}`),
  postbackPage: (params: LogQuery) => req<PostbackPage>(`/api/postbacks/page${logQs(params)}`),
  downloadClicksCsv: (params: LogQuery) => downloadCsv(`/api/clicks.csv${logQs(params)}`, "clicks.csv"),
  downloadConversionsCsv: (params: LogQuery) =>
    downloadCsv(`/api/conversions.csv${logQs(params)}`, "conversions.csv"),
  downloadPostbacksCsv: (params: LogQuery) => downloadCsv(`/api/postbacks.csv${logQs(params)}`, "postbacks.csv"),
  downloadPublisherClicksCsv: (params: LogQuery) =>
    downloadCsv(`/api/publisher/clicks.csv${logQs(params)}`, "publisher-clicks.csv"),
  downloadPublisherConversionsCsv: (params: LogQuery) =>
    downloadCsv(`/api/publisher/conversions.csv${logQs(params)}`, "publisher-conversions.csv"),
  approveConversion: (id: number) =>
    req<ConversionRow>(`/api/conversions/${id}/approve`, { method: "POST" }),
  rejectConversion: (id: number) =>
    req<ConversionRow>(`/api/conversions/${id}/reject`, { method: "POST" }),
  balances: () => req<Balances>("/api/balances"),
  payouts: () => req<PayoutRow[]>("/api/payouts"),
  invoices: () => req<InvoiceRow[]>("/api/invoices"),
  createPayout: (party_id: number, note?: string) =>
    req<PayoutRow>("/api/payouts", { method: "POST", body: JSON.stringify({ party_id, note }) }),
  createInvoice: (party_id: number, note?: string) =>
    req<InvoiceRow>("/api/invoices", { method: "POST", body: JSON.stringify({ party_id, note }) }),
  markInvoicePaid: (id: number) => req<InvoiceRow>(`/api/invoices/${id}/paid`, { method: "POST" }),
  publisherDashboard: () => req<AffiliateDashboard>("/api/publisher/dashboard"),
  publisherClicks: (range?: DateRange) => req<ClickRow[]>(`/api/publisher/clicks${qs(range)}`),
  publisherConversions: (range?: DateRange) => req<ConversionRow[]>(`/api/publisher/conversions${qs(range)}`),
  publisherPayouts: () => req<PayoutRow[]>("/api/publisher/payouts"),
  advertisers: () => req<Advertiser[]>("/api/advertisers"),
  advertiser: (id: number) => req<Advertiser>(`/api/advertisers/${id}`),
  advertiserDashboard: (id: number) => req<AdvertiserDashboard>(`/api/advertisers/${id}/dashboard`),
  createAdvertiser: (body: Partial<Advertiser>) =>
    req<Advertiser>("/api/advertisers", { method: "POST", body: JSON.stringify(body) }),
  updateAdvertiser: (id: number, body: Partial<Advertiser>) =>
    req<Advertiser>(`/api/advertisers/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  affiliates: () => req<Affiliate[]>("/api/affiliates"),
  affiliate: (id: number) => req<Affiliate>(`/api/affiliates/${id}`),
  affiliateDashboard: (id: number) => req<AffiliateDashboard>(`/api/affiliates/${id}/dashboard`),
  createAffiliate: (body: Partial<Affiliate>) =>
    req<Affiliate>("/api/affiliates", { method: "POST", body: JSON.stringify(body) }),
  updateAffiliate: (id: number, body: Partial<Affiliate>) =>
    req<Affiliate>(`/api/affiliates/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  offers: () => req<Offer[]>("/api/offers"),
  offer: (id: number) => req<Offer>(`/api/offers/${id}`),
  createOffer: (body: Partial<Offer>) =>
    req<Offer>("/api/offers", { method: "POST", body: JSON.stringify(body) }),
  updateOffer: (id: number, body: Partial<Offer>) =>
    req<Offer>(`/api/offers/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  trackingLink: (offerId: number, affiliateId: number) =>
    req<TrackingLink>(`/api/offers/${offerId}/tracking-link?affiliate_id=${affiliateId}`),
  aiStatus: () => req<AiStatus>("/api/ai/status"),
  aiScan: () => req<AiScanResult>("/api/ai/scan", { method: "POST" }),
  aiInsights: () => req<CampaignInsight[]>("/api/ai/insights"),
  aiFraud: () => req<FraudAlert[]>("/api/ai/fraud"),
  aiCopilot: (question: string) =>
    req<CopilotAnswer>("/api/ai/copilot", { method: "POST", body: JSON.stringify({ question }) }),
  aiCopilotHistory: () => req<CopilotHistoryItem[]>("/api/ai/copilot/history"),
  aiReconcile: () => req<ReconciliationRun[]>("/api/ai/reconcile"),
  aiReconcileRun: (id: number) => req<ReconciliationRun>(`/api/ai/reconcile/${id}`),
  aiReconcileUpload: (advertiserId: number, file: File) => {
    const body = new FormData();
    body.set("advertiser_id", String(advertiserId));
    body.set("file", file);
    return req<ReconciliationRun>("/api/ai/reconcile/upload", { method: "POST", body });
  },
};

export type UserAccount = {
  id: number;
  username: string;
  email: string;
  name: string;
  role: string;
  status: string;
  last_login_at?: string | null;
  created_at?: string | null;
  affiliate_id?: number | null;
};

export type AuthSession = {
  access_token: string;
  token_type: string;
  user: UserAccount;
};

export type RegisterResult = {
  ok: boolean;
  message: string;
  user: UserAccount;
};

export type Summary = {
  advertisers: number;
  affiliates: number;
  offers: number;
  live_offers: number;
  live_affiliates: number;
  clicks: number;
  conversions: number;
  pending_conversions?: number;
  revenue: number;
  payout: number;
  cost: number;
  margin: number;
};

export type StatsRow = {
  offer_id: number;
  offer_name: string;
  affiliate_id: number;
  affiliate_name: string;
  clicks: number;
  conversions: number;
  cr_percent: number;
  revenue: number;
  payout: number;
  cost: number;
  margin: number;
};

export type Advertiser = {
  id: number;
  name: string;
  contact_email?: string | null;
  status: string;
  postback_secret?: string | null;
  postback_ip_allow?: string | null;
  created_at?: string | null;
};

export type Affiliate = {
  id: number;
  name: string;
  company?: string | null;
  email: string;
  status: string;
  user_id?: number | null;
  password?: string;
  created_at?: string | null;
};

export type Offer = {
  id: number;
  name: string;
  advertiser_id: number;
  advertiser_name?: string | null;
  destination_url: string;
  pricing_model?: string;
  revenue: number;
  payout: number;
  currency: string;
  geo?: string | null;
  devices?: string | null;
  os_allow?: string | null;
  sources?: string | null;
  trafficback_url?: string | null;
  daily_cap?: number | null;
  daily_click_cap?: number | null;
  status: string;
  created_at?: string | null;
};

export type ClickRow = {
  id: number;
  click_id: string;
  offer_id: number;
  affiliate_id: number;
  country?: string | null;
  device?: string | null;
  os?: string | null;
  source?: string | null;
  aff_click_id?: string | null;
  aff_sub1?: string | null;
  aff_sub2?: string | null;
  aff_sub3?: string | null;
  aff_sub4?: string | null;
  aff_sub5?: string | null;
  referrer?: string | null;
  ip?: string | null;
  created_at?: string | null;
};

export type ConversionRow = {
  id: number;
  click_id: string;
  offer_id: number;
  affiliate_id: number;
  revenue: number;
  payout: number;
  status: string;
  payout_status?: string;
  invoice_status?: string;
  event?: string | null;
  sale?: number | null;
  currency?: string | null;
  adv_sub1?: string | null;
  adv_sub2?: string | null;
  adv_sub3?: string | null;
  adv_sub4?: string | null;
  adv_sub5?: string | null;
  created_at?: string | null;
};

export type PostbackLogRow = {
  id: number;
  click_id?: string | null;
  offer_id?: number | null;
  advertiser_id?: number | null;
  method: string;
  channel: string;
  ip?: string | null;
  ok: number;
  message: string;
  payload?: string | null;
  created_at?: string | null;
};

export type ClickPage = { items: ClickRow[]; total: number; limit: number; offset: number };
export type ConversionPage = { items: ConversionRow[]; total: number; limit: number; offset: number };
export type PostbackPage = { items: PostbackLogRow[]; total: number; limit: number; offset: number };

export type PayoutRow = {
  id: number;
  affiliate_id: number;
  amount: number;
  status: string;
  note?: string | null;
  created_at?: string | null;
};

export type InvoiceRow = {
  id: number;
  advertiser_id: number;
  amount: number;
  status: string;
  note?: string | null;
  created_at?: string | null;
};

export type Balances = {
  affiliate_unpaid: number;
  advertiser_unbilled: number;
  publisher_paid: number;
  advertiser_billed: number;
};

export type TrackingLink = {
  offer_id: number;
  affiliate_id: number;
  tracking_url: string;
  tracking_url_template?: string;
  postback_url_template: string;
  pixel_url_template?: string;
  iframe_url_template?: string;
  postback_secret?: string | null;
};

export type AffiliateOfferDash = {
  offer_id: number;
  offer_name: string;
  clicks: number;
  conversions: number;
  cr_percent: number;
  payout: number;
  tracking_url: string;
  status: string;
};

export type AffiliateDashboard = {
  affiliate_id: number;
  clicks: number;
  conversions: number;
  cr_percent: number;
  payout: number;
  offers: AffiliateOfferDash[];
};

export type AdvertiserOfferDash = {
  offer_id: number;
  offer_name: string;
  clicks: number;
  conversions: number;
  cr_percent: number;
  revenue: number;
  daily_cap: number | null;
  conversions_today: number;
  cap_used_percent: number | null;
  status: string;
};

export type AdvertiserDashboard = {
  advertiser_id: number;
  clicks: number;
  conversions: number;
  cr_percent: number;
  revenue: number;
  offers: AdvertiserOfferDash[];
};

export type AiStatus = {
  llm_configured: boolean;
  model: string;
  narrator: string;
};

export type AiScanResult = {
  insights: number;
  fraud_alerts: number;
  scanned_at?: string | null;
};

export type CampaignInsight = {
  id: number;
  offer_id: number;
  severity: string;
  title: string;
  explanation: string;
  facts: {
    offer_name?: string;
    window?: string;
    previous_label?: string;
    latest_label?: string;
    previous_7_days?: Record<string, number>;
    latest_7_days?: Record<string, number>;
    signals?: string[];
    latest_publishers?: { affiliate_name: string; clicks: number; click_share: number; cr_percent: number }[];
    recommendation?: string;
  };
  created_at?: string | null;
};

export type FraudAlert = {
  id: number;
  affiliate_id: number;
  offer_id?: number | null;
  score: number;
  risk: string;
  explanation: string;
  facts: {
    affiliate_name?: string;
    offer_name?: string | null;
    reasons?: string[];
    today_clicks?: number;
    today_conversions?: number;
    recommendation?: string;
  };
  created_at?: string | null;
};

export type CopilotAnswer = {
  answer: string;
  facts: Record<string, unknown>;
  tools?: string[] | null;
};

export type CopilotHistoryItem = {
  id: number;
  question: string;
  answer: string;
  created_at?: string | null;
};

export type ReconciliationRun = {
  id: number;
  advertiser_id: number;
  report_id: number;
  recorded: number;
  advertiser_approved: number;
  missing_count: number;
  rejected_count: number;
  mismatch_count: number;
  duplicate_count: number;
  extra_count: number;
  disputed_revenue: number;
  summary: string;
  draft_email: string;
  facts: {
    advertiser_name?: string;
    missing?: { click_id: string; revenue: number; status: string }[];
    rejected?: { click_id: string; revenue: number; reason?: string | null }[];
    mismatch?: { click_id: string; ms_status: string; report_status: string; revenue: number }[];
    duplicates?: string[];
    extra?: { click_id: string; status: string }[];
  };
  created_at?: string | null;
};
