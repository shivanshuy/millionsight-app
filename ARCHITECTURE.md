# Millionsight App architecture

Millionsight App is the **operator and publisher panel** for the Millionsight tracking network. It is a React single-page app. Durable data lives on the API (`millionsight-server`). This UI does not open a database connection.

Companion API: [millionsight-server](https://github.com/shivanshuy/millionsight-server)  
This repo: [millionsight-app](https://github.com/shivanshuy/millionsight-app)

Server-side architecture (schema, `/c`, `/postback`, SQLite / Postgres): that repo’s `ARCHITECTURE.md`.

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

```text
 Browser
   |
   |  http://127.0.0.1:5173     React UI (Vite)
   |  sessionStorage ms_token
   |  localStorage  ms_theme
   |
   |  fetch + Authorization: Bearer
   v
 FastAPI  http://127.0.0.1:8080
   |
   +-- /api/auth/*            login, register, forgot, reset, me, password
   +-- /api/*                 admin / operator
   +-- /api/publisher/*       publisher
   +-- /api/ai/*              intelligence + copilot
   +-- /c  /postback          tracking (opened in the browser, not recorded by this SPA)
   +-- /demo/landing          local advertiser page
```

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

Routing is **hash-based**. `parseHash` maps the hash to `{ tab, screen, intel }`.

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

```text
User action (save offer, approve conversion, Get link)
        |
        v
  App.tsx handler
        |
        v
  api.ts  →  fetch(VITE_API_URL + path)
        |      Authorization: Bearer <ms_token>
        v
  FastAPI  →  SQLite or PostgreSQL
        |
        v
  JSON  →  React state  →  tables / dashboards
```

After login, `refresh()` loads the lists for the current role. Lists reload after create / update. Detail screens fetch the record and its dashboard.

API errors are parsed from JSON `detail` and shown in the panel error banner. Network failure (API down) surfaces the same way.

Clicks and conversions are **not** created by React. After Get link, a browser must open the tracking URL so the API records `/c`. CPA money waits for `/postback` and then Approve. CPC records an auto-approved conversion on a valid click.

---

## 9. HTTP surface used by the UI

All of these go through `src/api.ts`.

**Auth:** login, register, logout, me, password, forgot-password, reset-password  

**Users (admin):** list, approve, disable, role, reset-link  

**Catalog:** advertisers, affiliates, offers (list / get / create / update), advertiser dashboard, affiliate dashboard, tracking-link  

**Ops:** stats summary, stats, clicks, conversions, approve, reject, balances, invoices, payouts, mark invoice paid  

**Publisher:** dashboard, clicks, conversions, payouts  

**AI:** status, scan, insights, fraud, copilot, copilot history, reconcile list, reconcile run, reconcile upload  

---

## 10. Theming and layout

Two themes, stored in `localStorage` as `ms_theme`:

| Id | Look |
| --- | --- |
| `white-dwarf` | Light palette (default). Also the fallback if an old id such as `vettvangur` is stored |
| `black-hole` | Dark grey + orange |

`data-theme` on `<html>` switches CSS variables in `themes.css`. Layout tokens (radius, type scale, fonts) stay shared; colors change per theme.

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
