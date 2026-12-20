# Millionsight App architecture

Millionsight App is the **operator and publisher panel** for the Millionsight tracking network. It is a React single-page app. Durable data lives on the API (`millionsight-server`). This UI does not open a database connection.

Companion API: [millionsight-server](https://github.com/shivanshuy/millionsight-server)  
This repo: [millionsight-app](https://github.com/shivanshuy/millionsight-app)  
Start / stop: [README.md](./README.md)  
API contracts, schema, `/c`, `/postback`: server `ARCHITECTURE.md`

This file also lists **which UI page calls which API**, with full input and output.

---

## How to read this document

| Reader | Read first | Then |
| --- | --- | --- |
| New UI developer | §§1–6, README | §9 for the page you will change |
| Architect | §§2, 6, 8, 9, 14 | Server architecture for persistence and tracking |
| Operator / demo | README first loop | §7 screens |

There is **no automated test suite** in this repo. After a UI change, run `npm run build` (`tsc` + Vite) and click through the affected hash routes against a running API.

### Contents

1. [What the UI is for](#1-what-the-ui-is-for)
2. [Runtime topology](#2-runtime-topology)
3. [Tooling](#3-tooling)
4. [Source layout](#4-source-layout)
5. [Boot and auth](#5-boot-and-auth)
6. [Routing](#6-routing)
7. [Screens](#7-screens)
8. [Data flow](#8-data-flow)
9. [Server APIs used by each page](#9-server-apis-used-by-each-page)
10. [Theming and layout](#10-theming-and-layout)
11. [Client security notes](#11-client-security-notes)
12. [Build and deploy shape](#12-build-and-deploy-shape)
13. [Dependency on the server](#13-dependency-on-the-server)
14. [Developer map](#14-developer-map)
15. [Known limits](#15-known-limits)

---

## 1. What the UI is for

| Who logs in | What they see |
| --- | --- |
| `admin` | Full network: advertisers, affiliates, offers, stats, conversions, settlements, intelligence, help, **Users** |
| `operator` | Same ops screens after approval. The users tab is labeled **Access** (own password only) |
| `publisher` | Dashboard, clicks, conversions, payouts, help. Own traffic and money only |

The panel is how ops:

1. Create advertisers, affiliates, and offers
2. Generate tracking links for a chosen publisher
3. Watch clicks and conversions
4. Approve or reject CPA conversions
5. Issue invoices and payouts

Publishers use the same login page. Hash routes they cannot open are rewritten to their own tabs.

Currency in the panel is **INR** (`₹`). Amounts come from the API.

---

## 2. Runtime topology

```mermaid
flowchart LR
  Browser["Browser :5173"]
  UI["React SPA"]
  SS["sessionStorage ms_token"]
  LS["localStorage ms_theme"]
  API["FastAPI :8080"]

  Browser --> UI
  UI --> SS
  UI --> LS
  UI -->|"fetch + Bearer"| API
  Browser -->|"open tracking URL"| API
```

The SPA talks JSON to `/api/*`. Click recording happens when a **browser** opens `/c`, not when React renders a table.

| Process | Port | Role |
| --- | --- | --- |
| Vite dev server | 5173 | Serves the UI. Bound to `127.0.0.1` in `vite.config.ts` |
| Millionsight API | 8080 | Required. The panel cannot load data without it |
| Tracking URLs | 8080 | `/c` and `/postback` are used by publishers and advertisers |

The API URL comes from `VITE_API_URL` (`.env` / `.env.example`). Default if unset: `http://127.0.0.1:8080`.

The API CORS allow-list is `http://127.0.0.1:5173` and `http://localhost:5173`. Open the UI on one of those origins.

Vite inlines `VITE_*` at **build time**. A production `dist/` rebuild is required if the API host changes.

---

## 3. Tooling

| Tool | Role |
| --- | --- |
| **React 19** + **react-dom 19** | UI components and state |
| **TypeScript ~5.7** | Strict types for routes, forms, and API payloads |
| **Vite 6** | Dev server, HMR, production bundler |
| **@vitejs/plugin-react 4** | JSX transform and Fast Refresh |
| **CSS** (`index.css`, `App.css`, `themes.css`) | Base layout, panel, Help docs, Intelligence, Copilot, themes |
| **Google Fonts** | Lato (body), Nunito (display), IBM Plex Mono |
| **sessionStorage** | Bearer token `ms_token` |
| **localStorage** | Theme `ms_theme` only. Any leftover `ms_token` there is cleared |
| **Hash routing** | `#/offers/12`. No React Router package |
| **npm** | `package.json` + `package-lock.json` |

There is no Redux, no UI component library, and no BFF. `src/api.ts` is the only HTTP client.

TypeScript (`tsconfig.json`): `strict`, `noUnusedLocals`, `noUnusedParameters`, `jsx: react-jsx`, `noEmit`. `npm run build` runs `tsc` then `vite build`.

### Scripts

| Command | What it does |
| --- | --- |
| `npm install` | Installs dependencies |
| `npm run dev` | Vite dev server on port 5173 |
| `npm run build` | Typecheck, then write static files to `dist/` |
| `npm run preview` | Serve the production build locally |

Node 20+ is enough. This repo has no Docker, nginx, or CI config.

---

## 4. Source layout

```text
index.html              Shell, fonts, favicon, script → /src/main.tsx
vite.config.ts          React plugin, host 127.0.0.1, port 5173
package.json            Scripts and versions
tsconfig.json           Strict TypeScript, include src
.env.example            VITE_API_URL
src/main.tsx            React 19 StrictMode mount
src/App.tsx             Auth, hash router, chrome, all main screens
src/api.ts              Types + fetch helpers
src/Help.tsx            Affiliate knowledge base (left-nav articles)
src/Intelligence.tsx    Insights, copilot, reconciliation, fraud
src/CopilotDock.tsx     Header Copilot dock (operators only)
src/index.css           Base styles
src/App.css             Panel, forms, help, intelligence
src/themes.css          White Dwarf / Black Hole tokens
src/vite-env.d.ts       Vite client types
public/favicon.svg
```

`src/main.ts`, `src/counter.ts`, `src/style.css`, and leftover starter assets are unused. The live entry is `src/main.tsx`.

---

## 5. Boot and auth

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as App.tsx
  participant API as FastAPI

  B->>A: load main.tsx
  A->>A: read sessionStorage ms_token
  alt token present
    A->>API: GET /api/auth/me
    API-->>A: User
    A->>API: role refresh batch
  else no token
    A-->>B: login / register / forgot / reset
  end
  B->>A: submit login
  A->>API: POST /api/auth/login
  API-->>A: access_token + user
  A->>A: sessionStorage ms_token
  A-->>B: hash #/overview
```

1. `main.tsx` renders `<App />` into `#root`.
2. App reads `ms_token` from `sessionStorage`. Old copies in `localStorage` are removed.
3. If a token exists, the UI calls `GET /api/auth/me`.
4. Unauthenticated users see login / register / forgot / reset.
5. Successful login stores `access_token` and loads role-specific data.

Auth hashes:

| Hash | Screen |
| --- | --- |
| `#/login` or empty | Sign in |
| `#/register` | New operator request |
| `#/forgot` | Forgot password |
| `#/reset/{token}` | Set a new password |

Register creates a **pending** operator. An admin must approve before that account can open the panel.

Logout calls `POST /api/auth/logout`, then clears the token.

Password rules are enforced by the API. **Users** (admin) can approve, disable, change admin/operator role, and issue a reset link. **Access** (operator) is password change only.

The bearer token is sent as `Authorization: Bearer …` on every JSON request. FormData uploads (reconciliation CSV) skip `Content-Type: application/json` so the browser can set the multipart boundary.

---

## 6. Routing

```mermaid
flowchart TD
  Hash["window.location.hash"] --> Auth{Signed in?}
  Auth -->|no| AuthScreens["#/login #/register #/forgot #/reset/token"]
  Auth -->|yes| Role{role}
  Role -->|publisher| Pub["overview clicks conversions payouts help"]
  Role -->|admin or operator| Ops["overview advertisers affiliates offers stats conversions settlements intelligence help users"]
  Ops --> Entity["list / new / id / id/edit"]
  Ops --> Intel["intelligence/insights|copilot|reconciliation|fraud"]
```

Routing is **hash-based**. `parseHash` maps the hash to `{ tab, screen, intel }`. There is no React Router package.

| Hash | Screen |
| --- | --- |
| `#/overview` | Dashboard |
| `#/advertisers` | Advertiser list |
| `#/advertisers/3` | Advertiser detail + dashboard |
| `#/advertisers/3/edit` | Edit advertiser |
| `#/offers/new` | Create offer |
| `#/offers/new/3` | Create offer pre-filled for advertiser 3 |
| `#/offers/8/edit` | Edit offer |
| `#/intelligence` or `#/intelligence/insights` | Insights |
| `#/intelligence/copilot` | In-page Copilot |
| `#/intelligence/reconciliation` | CSV reconcile |
| `#/intelligence/fraud` | Traffic review |
| `#/help` | Knowledge base |
| `#/users` | Users (admin) or Access (operator) |
| `#/clicks` / `#/payouts` | Publisher tabs |

Entity screens: `list` → `detail` → `edit`, plus `create`.

Unknown operator hashes fall back to overview. Publishers hitting a forbidden tab are replaced onto an allowed tab.

`routeHash` writes the hash when the user navigates in the UI. Browser Back uses hash history (`canHistoryBack`). The command-bar Back button walks the parent route (edit → detail → list).

---

## 7. Screens

```mermaid
flowchart LR
  subgraph chrome [Signed-in chrome]
    Top[Top bar tabs + Copilot + theme + logout]
    Rail[Workspace rail]
    Cmd[Command bar Back / New / Edit]
    Stage[Stage body]
  end
  Top --> Stage
  Rail --> Stage
  Cmd --> Stage
```

### Operator / admin

| Tab | Purpose |
| --- | --- |
| Overview | Network totals for the selected date range: advertisers, live affiliates/offers, clicks, approved conversions, pending review, revenue, cost, margin |
| Advertisers | CRUD + advertiser dashboard (offers, clicks, cap use, revenue) |
| Affiliates | CRUD + affiliate dashboard + per-offer tracking URLs |
| Offers | CRUD, CPA/CPC fields, Get link, postback template |
| Stats | Per offer / affiliate performance (clicks, CR, revenue, payout, margin) |
| Conversions | Pending queue, approve / reject |
| Settlements | Balances, invoices, payouts, mark invoice paid |
| Intelligence | Insights, copilot, CSV reconcile, fraud |
| Help | Knowledge base |
| Users / Access | Admin user control, or own password |

Date range (`date_from` / `date_to`) is sent on summary, stats, clicks, and conversions.

### Offer create / edit

Fields:

| Field | Meaning |
| --- | --- |
| Name | Offer label |
| Advertiser | Owning brand |
| Pricing model | `cpa` (also CPI/CPL — pay on conversion) or `cpc` (pay on click) |
| Destination URL | Advertiser landing. Default for a new offer: `{VITE_API_URL}/demo/landing` |
| Revenue | What the advertiser pays the network |
| Payout | What the network pays the publisher |
| Geo | Default `IN` |
| Devices / OS / traffic sources | Targeting lists, or ALL |
| Trafficback URL | Redirect when the click is rejected |
| Daily conversion cap | Caps conversions |
| Daily click cap | Caps clicks (CPC default 500 on a new form) |
| Status | Active / paused |
| Currency | `INR` on save |

CPA defaults on a new form: revenue 100, payout 80, conversion cap 80.  
CPC defaults: revenue 2, payout 1.5, click cap 500.

**Get link** calls `GET /api/offers/{id}/tracking-link?affiliate_id=`.  
The tracking URL is `{PUBLIC_BASE_URL}/c?o={offer}&a={affiliate}` from the API.  
The advertiser URL is the offer **destination**. The click id is appended by `/c` as `clickid`.

### Publisher

Dashboard, clicks, conversions, payouts, help. Data comes only from:

- `GET /api/publisher/dashboard`
- `GET /api/publisher/clicks`
- `GET /api/publisher/conversions`
- `GET /api/publisher/payouts`

The publisher dashboard lists offers with that publisher’s tracking URL.

### Help knowledge base

`Help.tsx` is a docs layout: left article list, “In this article” TOC, and article body. Header title: **Affiliate knowledge base**.

| Article id | Nav label |
| --- | --- |
| `tracking` | Millionsight tracking |
| `glossary` | Core words |
| `chain` | 4-tier chain |
| `models` | Payout models |
| `money` | Money flows |
| `platforms` | Trackers & panels |

Help is available to operators and publishers. It is static content in the UI; demo landing URLs use `api.demoLanding`.

### Intelligence and Copilot

`Intelligence.tsx` talks to `/api/ai/*`:

| View | API |
| --- | --- |
| Insights | `POST /api/ai/scan`, `GET /api/ai/insights` |
| Copilot | `POST /api/ai/copilot`, `GET /api/ai/copilot/history` |
| Reconciliation | `GET /api/ai/reconcile`, `POST /api/ai/reconcile/upload` |
| Traffic review | `GET /api/ai/fraud` |
| Status | `GET /api/ai/status` (whether an LLM narrator is configured) |

`CopilotDock` is opened from the header agent button. It uses the same copilot API and history. Both Intelligence and the dock are hidden for publishers.

LLM narration is optional on the server (`LLM_API_KEY`). Insights, fraud, and reconcile still run without it.

---

## 8. Data flow

```mermaid
flowchart TD
  User[User action] --> Handler[App.tsx / Intelligence / CopilotDock]
  Handler --> Client["api.ts fetch"]
  Client --> API[FastAPI]
  API --> DB[(SQLite or PostgreSQL)]
  API --> JSON[JSON]
  JSON --> State[React state]
  State --> View[Tables and dashboards]
```

While signed in, `refresh()` reloads the role batch every **5 seconds**. Date changes and successful writes also call `refresh()`.

After login, `refresh()` loads the lists for the current role. Lists reload after create / update. Detail screens fetch the record and its dashboard.

API errors are parsed from JSON `detail` and shown in the panel error banner. Network failure (API down) surfaces the same way.

Clicks and conversions are **not** created by React. After Get link, a browser must open the tracking URL so the API records `/c`. CPA money waits for `/postback` and then Approve. CPC records an auto-approved conversion on a valid click.

---

## 9. Server APIs used by each page

All panel calls go through `src/api.ts` to `{VITE_API_URL}` (default `http://127.0.0.1:8080`).

Failed calls throw. The panel shows JSON `detail` in the error banner. Validation failures are HTTP 422.

### 9.1 Request rules

| Item | Behavior in this UI |
| --- | --- |
| Auth | After login, every call sends `Authorization: Bearer <ms_token>` from `sessionStorage` |
| JSON | `Content-Type: application/json` except CSV upload |
| CSV upload | `FormData` (`advertiser_id` + `file`). Browser sets the multipart boundary |
| Date range | From / To live on Overview, Stats, and Conversions. When filled, `refresh()` sends `date_from` / `date_to` as `YYYY-MM-DD` on summary, stats, clicks, and conversions |
| Poll | While signed in, `refresh()` repeats every **5 seconds** |
| Confirm fields | Register, reset, and change-password **confirm** inputs stay in the browser. They are not sent |

Shared success objects:

**User** — `id`, `username`, `email`, `name`, `role`, `status`, `affiliate_id`, `last_login_at`, `created_at`

**Session** — `{ access_token, token_type: "bearer", user }`

**Advertiser** — `id`, `name`, `contact_email`, `status`, `created_at`

**Affiliate** — `id`, `name`, `company`, `email`, `status`, `user_id`, `created_at`. Password is never returned.

**Offer** — `id`, `name`, `advertiser_id`, `advertiser_name`, `destination_url`, `pricing_model`, `revenue`, `payout`, `currency`, `geo`, `devices`, `os_allow`, `sources`, `trafficback_url`, `daily_cap`, `daily_click_cap`, `status`, `created_at`

**Click** — `id`, `click_id`, `offer_id`, `affiliate_id`, `country`, `device`, `os`, `source`, `created_at`

**Conversion** — `id`, `click_id`, `offer_id`, `affiliate_id`, `revenue`, `payout`, `status`, `payout_status`, `invoice_status`, `created_at`

**Payout** — `id`, `affiliate_id`, `amount`, `status`, `note`, `created_at`

**Invoice** — `id`, `advertiser_id`, `amount`, `status`, `note`, `created_at`

---

### 9.2 Session boot (every signed-in visit)

| When | Call | Input | Output |
| --- | --- | --- | --- |
| App load, token present | `GET /api/auth/me` | Bearer only | **User**. On 401 the UI clears the token and shows login |
| After login, operator/admin | batch below | Bearer + optional dates | Lists stored in React state |
| After login, publisher | publisher batch below | Bearer | Own dashboard / clicks / conversions / payouts |

**Operator / admin `refresh()`** (runs on login, date change, and the 5s poll):

| Method | URL | Input | Output used by |
| --- | --- | --- | --- |
| GET | `/api/stats/summary` | query `date_from`, `date_to` optional | Overview |
| GET | `/api/advertisers` | none | Advertiser list, invoice form, offer form |
| GET | `/api/affiliates` | none | Affiliate list, Get link, payout form |
| GET | `/api/offers` | none | Offer list, Get link |
| GET | `/api/stats` | optional dates | Stats table |
| GET | `/api/conversions` | optional dates. UI does **not** send `status` | Conversions table |
| GET | `/api/clicks` | optional dates | Stats “Recent clicks” |
| GET | `/api/balances` | none | Settlements metrics |
| GET | `/api/payouts` | none | Settlements payout table |
| GET | `/api/invoices` | none | Settlements invoice table |

If the open screen is an advertiser or affiliate **detail**, refresh also calls that dashboard. If the tab is Users and the role is admin, refresh also calls `GET /api/users`.

**Publisher `refresh()`:**

| Method | URL | Input | Output |
| --- | --- | --- | --- |
| GET | `/api/publisher/dashboard` | none | Dashboard metrics + offer links |
| GET | `/api/publisher/clicks` | none | Clicks page |
| GET | `/api/publisher/conversions` | none | Conversions page |
| GET | `/api/publisher/payouts` | none | Payouts page |

---

### 9.3 Login — `#/login`

**Page action:** Sign in.

`POST /api/auth/login`  
No token.

**Input**

```json
{ "identifier": "admin", "password": "admin123" }
```

`identifier` is the form field “Username or email”.

**Output 200**

```json
{
  "access_token": "…",
  "token_type": "bearer",
  "user": { "id": 1, "username": "admin", "role": "admin", "status": "active" }
}
```

The UI stores `access_token` and routes to `#/overview`.  
Errors shown: invalid credentials (401), pending/disabled (403), lockout/rate limit (429).

---

### 9.4 Register — `#/register`

**Page action:** Create account. Confirm password is checked locally.

`POST /api/auth/register`  
No token.

**Input**

```json
{ "name": "Priya Ops", "email": "priya@example.com", "password": "LongEnough1" }
```

**Output 200**

```json
{
  "ok": true,
  "message": "Account created. An admin must approve it before you can sign in.",
  "user": { "role": "operator", "status": "pending" }
}
```

The UI shows `message` and returns to login. It does **not** store a session.

---

### 9.5 Forgot password — `#/forgot`

`POST /api/auth/forgot-password`

**Input:** `{ "email": "priya@example.com" }`  
**Output 200:** `{ "ok": true, "message": "If that email belongs to an active account, …" }`  
The UI displays `message`.

---

### 9.6 Reset password — `#/reset/{token}`

`POST /api/auth/reset-password`

**Input**

```json
{ "token": "<from the hash>", "new_password": "NewSecret99" }
```

**Output 200:** `{ "ok": true, "message": "Password updated. Sign in with the new password." }`  
The UI then opens `#/login`.

---

### 9.7 Logout (header)

`POST /api/auth/logout`  
**Input:** Bearer. No body.  
**Output 200:** `{ "ok": true }`  
The UI clears the token even if this call fails.

---

### 9.8 Overview — `#/overview`

**Operator / admin** uses the refresh batch. The page reads `GET /api/stats/summary`.

**Summary output**

```json
{
  "advertisers": 2,
  "affiliates": 3,
  "offers": 4,
  "live_offers": 3,
  "live_affiliates": 2,
  "clicks": 40,
  "conversions": 12,
  "pending_conversions": 1,
  "revenue": 1200.0,
  "payout": 960.0,
  "cost": 960.0,
  "margin": 240.0
}
```

Changing From / To dates reloads the batch with those query params.

**Publisher overview** uses `GET /api/publisher/dashboard`.

```json
{
  "affiliate_id": 2,
  "clicks": 40,
  "conversions": 12,
  "cr_percent": 30.0,
  "payout": 960.0,
  "offers": [
    {
      "offer_id": 3,
      "offer_name": "FinSave India Android CPI",
      "clicks": 40,
      "conversions": 12,
      "cr_percent": 30.0,
      "payout": 960.0,
      "tracking_url": "http://127.0.0.1:8080/c?o=3&a=2",
      "status": "active"
    }
  ]
}
```

Opening a `tracking_url` is a browser navigation to `GET /c`, not an `api.ts` fetch.

---

### 9.9 Advertisers

#### List `#/advertisers`

Uses refresh: `GET /api/advertisers` → `Advertiser[]`.

#### Create `#/advertisers/new`

`POST /api/advertisers`

**Input** (from the form)

```json
{ "name": "FinSave", "contact_email": "ops@finsave.test", "status": "active" }
```

Empty email is omitted (`undefined`). Status is `active` or `paused`.

**Output 200:** `Advertiser` with new `id`. UI refreshes and opens the detail page.

#### Detail `#/advertisers/{id}`

| Call | Input | Output |
| --- | --- | --- |
| `GET /api/advertisers/{id}` | path id | `Advertiser` |
| `GET /api/advertisers/{id}/dashboard` | path id | dashboard below |

**Dashboard output**

```json
{
  "advertiser_id": 1,
  "clicks": 40,
  "conversions": 12,
  "cr_percent": 30.0,
  "revenue": 1200.0,
  "offers": [
    {
      "offer_id": 3,
      "offer_name": "FinSave India Android CPI",
      "clicks": 40,
      "conversions": 12,
      "cr_percent": 30.0,
      "revenue": 1200.0,
      "daily_cap": 80,
      "conversions_today": 4,
      "cap_used_percent": 5.0,
      "status": "active"
    }
  ]
}
```

#### Edit `#/advertisers/{id}/edit`

Loads `GET /api/advertisers/{id}`, then saves with `PUT /api/advertisers/{id}`.  
**Input / output:** same `Advertiser` fields as create.

---

### 9.10 Affiliates

#### List `#/affiliates`

`GET /api/affiliates` → `Affiliate[]`. Login column uses `user_id`.

#### Create `#/affiliates/new`

`POST /api/affiliates`

**Input**

```json
{
  "name": "Rohan Media",
  "company": "Rohan Ads",
  "email": "rohan@ads.test",
  "status": "active",
  "password": "PublisherPass1"
}
```

Password is required on create (UI `minLength` 10). The API creates the publisher login.

**Output 200:** `Affiliate` including `user_id`. Password is not returned.

#### Detail `#/affiliates/{id}`

| Call | Input | Output |
| --- | --- | --- |
| `GET /api/affiliates/{id}` | path id | `Affiliate` |
| `GET /api/affiliates/{id}/dashboard` | path id | affiliate dashboard |
| `GET /api/offers/{offer_id}/tracking-link?affiliate_id={id}` | Get link form: selected offer + this affiliate | tracking payload |

**Affiliate dashboard output**

```json
{
  "affiliate_id": 2,
  "clicks": 40,
  "conversions": 12,
  "cr_percent": 30.0,
  "payout": 960.0,
  "offers": [
    {
      "offer_id": 3,
      "offer_name": "FinSave India Android CPI",
      "clicks": 40,
      "conversions": 12,
      "cr_percent": 30.0,
      "payout": 960.0,
      "tracking_url": "http://127.0.0.1:8080/c?o=3&a=2",
      "status": "active"
    }
  ]
}
```

**Get link output**

```json
{
  "offer_id": 3,
  "affiliate_id": 2,
  "tracking_url": "http://127.0.0.1:8080/c?o=3&a=2",
  "postback_url_template": "http://127.0.0.1:8080/postback?clickid={clickid}"
}
```

The affiliate detail page displays `tracking_url`. The offer detail page displays both URL and postback template.

#### Edit `#/affiliates/{id}/edit`

`GET` then `PUT /api/affiliates/{id}`. Same body as create. Password may be omitted to keep the current publisher password.

---

### 9.11 Offers

#### List `#/offers`

`GET /api/offers` → `Offer[]`.

#### Create `#/offers/new` and `#/offers/new/{advertiserId}`

Needs `GET /api/advertisers` from refresh for the advertiser dropdown.

`POST /api/offers`

**Input**

```json
{
  "name": "FinSave India Android CPI",
  "advertiser_id": 1,
  "destination_url": "http://127.0.0.1:8080/demo/landing",
  "pricing_model": "cpa",
  "revenue": 100,
  "payout": 80,
  "geo": "IN",
  "devices": "mobile,desktop",
  "os_allow": "android",
  "sources": "instagram",
  "trafficback_url": "https://example.com/other-offer",
  "daily_cap": 80,
  "daily_click_cap": null,
  "status": "active",
  "currency": "INR"
}
```

Empty optional strings become `undefined`. Empty caps become `null`. Currency is always `INR` on save.

**Output 200:** `Offer`.

#### Detail `#/offers/{id}`

`GET /api/offers/{id}` → `Offer`.  
Get link: `GET /api/offers/{id}/tracking-link?affiliate_id={selected}` → tracking payload above.

#### Edit `#/offers/{id}/edit`

Load `GET /api/offers/{id}`, save `PUT /api/offers/{id}` with the same body as create.

---

### 9.12 Stats — `#/stats`

Reads refresh data:

| Call | Input | Page use |
| --- | --- | --- |
| `GET /api/stats?date_from=&date_to=` | optional dates | Performance table |
| `GET /api/clicks?date_from=&date_to=` | optional dates | Recent clicks (API max 300) |
| `GET /api/offers`, `GET /api/affiliates` | none | Resolve names for click rows |

**Stats row output**

```json
{
  "offer_id": 3,
  "offer_name": "FinSave India Android CPI",
  "affiliate_id": 2,
  "affiliate_name": "Rohan Media",
  "clicks": 40,
  "conversions": 12,
  "cr_percent": 30.0,
  "revenue": 1200.0,
  "payout": 960.0,
  "cost": 960.0,
  "margin": 240.0
}
```

---

### 9.13 Conversions — `#/conversions`

**Operator / admin**

| Call | Input | Output |
| --- | --- | --- |
| `GET /api/conversions` | optional `date_from`, `date_to` | `Conversion[]` (max 300) |
| `POST /api/conversions/{id}/approve` | path id, no body | updated `Conversion` (`status: approved`) |
| `POST /api/conversions/{id}/reject` | path id, no body | updated `Conversion` (`status: rejected`) |

Approve / Reject appear only when `status === "pending"`. After success the UI calls `refresh()`.

**Publisher** uses `GET /api/publisher/conversions` (max 200). No approve buttons.

---

### 9.14 Settlements — `#/settlements`

Loaded by refresh: balances, payouts, invoices, advertisers, affiliates.

**Balances output** (`GET /api/balances`)

```json
{
  "affiliate_unpaid": 960.0,
  "advertiser_unbilled": 1200.0,
  "publisher_paid": 0.0,
  "advertiser_billed": 0.0
}
```

**Create payout** — `POST /api/payouts`

```json
{ "party_id": 2, "note": "Week 51" }
```

`party_id` is the selected affiliate id. Empty note is omitted.  
**Output:** `Payout` (`status: "paid"`, amount = sum of that affiliate’s unpaid approved conversions).

**Create invoice** — `POST /api/invoices`

```json
{ "party_id": 1, "note": "December" }
```

`party_id` is the advertiser id.  
**Output:** `Invoice` (`status: "issued"`).

**Mark paid** — `POST /api/invoices/{id}/paid`  
No body. **Output:** `Invoice` with `status: "paid"`.

---

### 9.15 Users / Access — `#/users`

**Everyone on this page:** change own password.

`POST /api/auth/password`

```json
{ "current_password": "old-secret", "new_password": "NewSecret99" }
```

Confirm is local only.  
**Output:** new **Session**. UI replaces `ms_token`.

**Admin only**

| Page action | Call | Input | Output |
| --- | --- | --- | --- |
| Open Users | `GET /api/users` | none | `User[]` |
| Approve | `POST /api/users/{id}/approve` | path id | `User` (`status: active`) |
| Disable | `POST /api/users/{id}/disable` | path id | `User` (`status: disabled`) |
| Make admin / operator | `POST /api/users/{id}/role` | `{ "role": "admin" }` or `{ "role": "operator" }` | `User` |
| Reset link | `POST /api/users/{id}/reset-link` | path id | `{ "reset_url": "http://127.0.0.1:5173/#/reset/…", "expires_at": "…" }` |

Operators see Access (password form only). The UI does not call `/api/users` for them.

---

### 9.16 Publisher clicks and payouts

| Page | Call | Input | Output |
| --- | --- | --- | --- |
| `#/clicks` | `GET /api/publisher/clicks` | none | `Click[]` for this publisher |
| `#/payouts` | `GET /api/publisher/payouts` | none | `Payout[]` for this publisher |
| `#/conversions` | `GET /api/publisher/conversions` | none | `Conversion[]` including pending CPA |

Offer names on the clicks table come from `publisher/dashboard.offers`.

---

### 9.17 Help — `#/help`

Help does **not** call the API. It only prints `api.base` (`VITE_API_URL`) and `api.demoLanding` (`{API}/demo/landing`) inside the tracking article.

---

### 9.18 Intelligence — `#/intelligence/...`

Opening any Intelligence view loads all of these in parallel:

| Call | Input | Output |
| --- | --- | --- |
| `GET /api/ai/status` | none | `{ llm_configured, model, narrator }` |
| `GET /api/ai/insights` | none | insight cards |
| `GET /api/ai/fraud` | none | fraud alerts |
| `GET /api/ai/reconcile` | none | last recon runs |
| `GET /api/ai/copilot/history` | none | this operator’s last 20 Q&As |

**Scan network** (all Intelligence views): `POST /api/ai/scan`  
No body. **Output:** `{ "insights": 2, "fraud_alerts": 1, "scanned_at": "…" }`  
Then the view reloads the parallel GETs.

#### Insights `#/intelligence/insights`

Displays `GET /api/ai/insights`:

```json
{
  "id": 1,
  "offer_id": 3,
  "severity": "watch",
  "title": "…",
  "explanation": "…",
  "facts": {
    "offer_name": "…",
    "window": "7 days",
    "previous_label": "Previous 7 days",
    "latest_label": "Latest 7 days",
    "previous_7_days": { "clicks": 10, "cr_percent": 20 },
    "latest_7_days": { "clicks": 18, "cr_percent": 11 },
    "signals": ["Conversion rate changed by -45%"],
    "latest_publishers": [
      { "affiliate_name": "Rohan Media", "clicks": 18, "click_share": 100, "cr_percent": 11 }
    ],
    "recommendation": "…"
  },
  "created_at": "…"
}
```

#### Copilot `#/intelligence/copilot`

Ask: `POST /api/ai/copilot`  
**Input:** `{ "question": "How is my network performing today?" }`  
**Output:** `{ "answer": "…", "facts": { }, "tools": ["today_summary"] }`  
Then `GET /api/ai/copilot/history` → `[{ id, question, answer, created_at }]`.

#### Reconciliation `#/intelligence/reconciliation`

Needs advertisers from the operator refresh (`GET /api/advertisers`) for the dropdown.

Upload: `POST /api/ai/reconcile/upload`  
`multipart/form-data`: `advertiser_id`, `file` (CSV).

**Output:** one recon run:

```json
{
  "id": 1,
  "advertiser_id": 1,
  "report_id": 1,
  "recorded": 12,
  "advertiser_approved": 10,
  "missing_count": 1,
  "rejected_count": 0,
  "mismatch_count": 1,
  "duplicate_count": 1,
  "extra_count": 1,
  "disputed_revenue": 100.0,
  "summary": "…",
  "draft_email": "…",
  "facts": {
    "advertiser_name": "FinSave",
    "missing": [{ "click_id": "…", "revenue": 100, "status": "approved" }],
    "rejected": [],
    "mismatch": [],
    "duplicates": [],
    "extra": []
  },
  "created_at": "…"
}
```

The page then reloads `GET /api/ai/reconcile`. Selecting a past run uses that list item. The UI does **not** call `GET /api/ai/reconcile/{id}`.

#### Traffic review `#/intelligence/fraud`

Displays `GET /api/ai/fraud`:

```json
{
  "id": 1,
  "affiliate_id": 2,
  "offer_id": 3,
  "score": 40,
  "risk": "watch",
  "explanation": "…",
  "facts": {
    "affiliate_name": "Rohan Media",
    "offer_name": "…",
    "reasons": ["…"],
    "today_clicks": 20,
    "today_conversions": 8,
    "recommendation": "…"
  },
  "created_at": "…"
}
```

---

### 9.19 Header Copilot dock

Operators only. Opened from the header, not a hash page.

| When | Call | Input | Output |
| --- | --- | --- | --- |
| Dock opens | `GET /api/ai/copilot/history` | none | last 20 Q&As |
| Ask | `POST /api/ai/copilot` | `{ "question": "…" }` | `{ answer, facts, tools }` |
| After ask | `GET /api/ai/copilot/history` | none | refreshed history |

Same endpoints as the Intelligence Copilot view.

---

### 9.20 Browser URLs (not `api.ts` JSON)

These are opened in a tab or shown as links. The React app does not `fetch` them.

| URL | Where the UI shows it | What happens |
| --- | --- | --- |
| `{API}/c?o={offer}&a={affiliate}` | Get link, affiliate dashboard, publisher dashboard | API records the click and 302s to the destination with `clickid` |
| `{API}/demo/landing?clickid=` | Default offer destination | HTML page + Fire postback |
| `{API}/postback?clickid={clickid}` | Offer detail postback template | Records CPA conversion (pending) |

`{API}` for tracking links is whatever `PUBLIC_BASE_URL` the server put in `tracking_url`, usually the same host as `VITE_API_URL`.

---

### 9.21 Client helpers that are not live page calls

| Helper in `api.ts` | Status |
| --- | --- |
| `api.aiReconcileRun(id)` → `GET /api/ai/reconcile/{id}` | Defined, unused. Reconciliation uses the list payload |
| `GET /api/health` | Not called by the UI |
| `GET /api/ai/reconcile/sample.csv` | Not downloaded by the UI |

---

### 9.22 Page → API index

| Page | Hash | APIs |
| --- | --- | --- |
| Login | `#/login` | `POST /api/auth/login` |
| Register | `#/register` | `POST /api/auth/register` |
| Forgot | `#/forgot` | `POST /api/auth/forgot-password` |
| Reset | `#/reset/{token}` | `POST /api/auth/reset-password` |
| Boot | any signed-in | `GET /api/auth/me`, then role refresh batch |
| Logout | header | `POST /api/auth/logout` |
| Overview (ops) | `#/overview` | `GET /api/stats/summary` (+ refresh batch) |
| Overview (publisher) | `#/overview` | `GET /api/publisher/dashboard` |
| Advertisers | `#/advertisers` | list / get / dashboard / POST / PUT |
| Affiliates | `#/affiliates` | list / get / dashboard / POST / PUT / tracking-link |
| Offers | `#/offers` | list / get / POST / PUT / tracking-link |
| Stats | `#/stats` | `GET /api/stats`, `GET /api/clicks` |
| Conversions | `#/conversions` | ops: list + approve/reject. Publisher: `GET /api/publisher/conversions` |
| Settlements | `#/settlements` | balances, payouts, invoices, mark paid |
| Intelligence | `#/intelligence/*` | `/api/ai/status`, scan, insights, fraud, copilot, history, reconcile, upload |
| Copilot dock | header | copilot + history |
| Help | `#/help` | none |
| Users | `#/users` | password; admin also `/api/users*` |
| Access | `#/users` | `POST /api/auth/password` |
| Publisher clicks | `#/clicks` | `GET /api/publisher/clicks` |
| Publisher payouts | `#/payouts` | `GET /api/publisher/payouts` |

---

## 10. Theming and layout

Two themes, stored in `localStorage` as `ms_theme`:

| Id | Look |
| --- | --- |
| `white-dwarf` | Light palette (default). Also the fallback if an old id such as `vettvangur` is stored |
| `black-hole` | Dark grey + orange |

`data-theme` on `<html>` switches CSS variables in `themes.css`. Layout tokens (radius, type scale, fonts) stay shared; colors change per theme.

```mermaid
flowchart TB
  Top["Top bar: brand, tabs, Copilot, theme, logout"]
  Rail["Rail / mobile drawer"]
  Cmd["Command bar: Back and primary actions"]
  Body["Stage: metrics, forms, tables, Help docs"]
  Top --> Cmd --> Body
  Rail --> Body
```

Chrome:

- Top bar: product, tabs, Copilot launch (ops), theme switch, logout
- Workspace rail / drawer: same tabs as icons. Mobile menu under ~961px
- Command bar: Back, primary actions (New, Edit, Create offer, …)
- Fill panels scroll inside the stage

Help uses a two-column docs layout (`.help-docs`) so several articles fit.

---

## 11. Client security notes

- The bearer token lives in `sessionStorage`, so it ends with the tab session.
- `hasSessionToken` always strips `ms_token` from `localStorage`.
- The UI hides operator vs publisher navigation. **Authorization is enforced by the API.**
- Do not commit `.env`. It is gitignored (`node_modules/`, `dist/`, `.env`). `.env.example` only documents `VITE_API_URL`.
- Change the bootstrap admin password after first login on any shared machine.

---

## 12. Build and deploy shape

**Dev:** Vite serves TypeScript sources with HMR.  
**Prod:** `npm run build` writes static files to `dist/`. Those files still need the API at the `VITE_API_URL` that was set when the bundle was built.

Typical local pair: API `:8080` + UI `:5173`.

---

## 13. Dependency on the server

Start order: **API first, then UI.**  
Stop order: **UI, then API.** Commands: `README.md`.

The demo landing is `{API}/demo/landing`. Tracking host comes from the API `PUBLIC_BASE_URL` (default `http://127.0.0.1:8080`), not from Vite.

---

## 14. Developer map

| You want to… | Start here |
| --- | --- |
| Change a screen or form | `src/App.tsx` |
| Add an API call | `src/api.ts`, then the screen |
| Change Help articles | `src/Help.tsx` |
| Change Intelligence / Copilot | `src/Intelligence.tsx`, `src/CopilotDock.tsx` |
| Change colors | `src/themes.css` (`data-theme`) |
| Change layout / Help docs CSS | `src/App.css` |
| Point at another API | `.env` `VITE_API_URL`, restart `npm run dev` (rebuild for production) |
| Add a hash route | `parseHash`, `routeHash`, `tabs` / `publisherTabs`, and the stage body in `App.tsx` |

`src/main.ts`, `src/counter.ts`, and `src/style.css` are leftover Vite starter files. Do not boot from them.

Role UI is a convenience. The API still returns 401/403 if a publisher calls an operator route.

---

## 15. Known limits

- No automated tests in-repo.
- Hash routing only. Deep links must include `#/…`.
- Session dies with the tab (`sessionStorage`).
- CORS on the API allows only `127.0.0.1:5173` and `localhost:5173`.
- `VITE_API_URL` is compiled into the production bundle.
- The 5-second poll refetches the whole operator batch, including clicks and conversions.
- `api.aiReconcileRun` exists but no page calls `GET /api/ai/reconcile/{id}`.
- Help is static copy in the bundle, not CMS content.
