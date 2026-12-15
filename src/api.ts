const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8080";

function token() {
  return localStorage.getItem("ms_token") || "";
}

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  const t = token();
  if (t) headers.set("Authorization", `Bearer ${t}`);
  const res = await fetch(`${API}${path}`, { ...init, headers });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || res.statusText);
  }
  return res.json() as Promise<T>;
}

export const api = {
  base: API,
  login: (username: string, password: string) =>
    req<{ access_token: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  summary: () => req<Summary>("/api/stats/summary"),
  stats: () => req<StatsRow[]>("/api/stats"),
  advertisers: () => req<Advertiser[]>("/api/advertisers"),
  createAdvertiser: (body: Partial<Advertiser>) =>
    req<Advertiser>("/api/advertisers", { method: "POST", body: JSON.stringify(body) }),
  affiliates: () => req<Affiliate[]>("/api/affiliates"),
  createAffiliate: (body: Partial<Affiliate>) =>
    req<Affiliate>("/api/affiliates", { method: "POST", body: JSON.stringify(body) }),
  offers: () => req<Offer[]>("/api/offers"),
  createOffer: (body: Partial<Offer>) =>
    req<Offer>("/api/offers", { method: "POST", body: JSON.stringify(body) }),
  trackingLink: (offerId: number, affiliateId: number) =>
    req<TrackingLink>(`/api/offers/${offerId}/tracking-link?affiliate_id=${affiliateId}`),
};

export type Summary = {
  advertisers: number;
  affiliates: number;
  offers: number;
  clicks: number;
  conversions: number;
  revenue: number;
  payout: number;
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
  margin: number;
};

export type Advertiser = {
  id: number;
  name: string;
  contact_email?: string;
  status: string;
};

export type Affiliate = {
  id: number;
  name: string;
  company?: string;
  email: string;
  status: string;
};

export type Offer = {
  id: number;
  name: string;
  advertiser_id: number;
  advertiser_name?: string;
  destination_url: string;
  revenue: number;
  payout: number;
  currency: string;
  geo?: string;
  daily_cap?: number;
  status: string;
};

export type TrackingLink = {
  offer_id: number;
  affiliate_id: number;
  tracking_url: string;
  postback_url_template: string;
};