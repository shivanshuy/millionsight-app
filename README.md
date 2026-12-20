# Millionsight App

Millionsight App is the **web panel** for the Millionsight affiliate network. Operators manage advertisers, publishers, offers, tracking links, conversions, and settlements. Publishers sign in on the same site and see only their own clicks, conversions, and payouts.

The API and database live in **millionsight-server**. This repo is the React UI only.

| Doc | Use it for |
| --- | --- |
| This README | Install, start, stop, first UI loop, troubleshooting |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Screens, routing, diagrams, page-by-page API input/output |
| API [README](https://github.com/shivanshuy/millionsight-server/blob/master/README.md) | Backend start/stop and database |
| API [ARCHITECTURE](https://github.com/shivanshuy/millionsight-server/blob/master/ARCHITECTURE.md) | Full server contracts |

---

## Contents

- [What you can do here](#what-you-can-do-here)
- [Prerequisites](#prerequisites)
- [First-time setup](#first-time-setup)
- [Start](#start)
- [Stop](#stop)
- [Production build](#production-build-optional)
- [First loop in the UI](#first-loop-in-the-ui)
- [Troubleshooting](#troubleshooting)
- [Useful URLs](#useful-urls)
- [New developer path](#new-developer-path)
- [Git](#git)

---

## What you can do here

- Log in, register, reset password
- Create and edit advertisers, affiliates, offers (CPA and CPC)
- Generate a publisher tracking link and copy the postback template
- Review clicks and approve / reject conversions
- Create invoices and payouts
- Read the Help knowledge base
- Use Intelligence and the header Copilot (needs the API)
- Switch White Dwarf / Black Hole themes

```mermaid
flowchart TB
  Login[Login] --> Role{Role}
  Role -->|admin / operator| Ops[Ops tabs]
  Role -->|publisher| Pub[Dashboard clicks conversions payouts help]
  Ops --> Setup[Advertiser + affiliate + offer]
  Setup --> Link[Get link]
  Link --> Track["Open /c in the browser"]
  Track --> Conv[Approve CPA / CPC already billed]
  Conv --> Settle[Invoice and payout]
```

---

## Prerequisites

- Node.js 20+
- npm
- Millionsight API running on port **8080**

Repos:

- UI: https://github.com/shivanshuy/millionsight-app
- API: https://github.com/shivanshuy/millionsight-server

---

## First-time setup

Set up and start the API first (see the server README). Then:

```powershell
cd D:\projects\ai-projects\millionsight-app
npm install
copy .env.example .env
```

`.env` should contain:

```env
VITE_API_URL=http://127.0.0.1:8080
```

Open the UI at **http://127.0.0.1:5173**. The API only allows that origin (and `http://localhost:5173`).

---

## Start

Use two terminals. **API first, then UI.** Leave both windows open.

```mermaid
flowchart LR
  A["Terminal 1: Uvicorn :8080"] --> B["Terminal 2: npm run dev :5173"]
  B --> C["Browser http://127.0.0.1:5173"]
```

### 1. Start the API

```powershell
cd D:\projects\ai-projects\millionsight-server
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --host 127.0.0.1 --port 8080
```

Wait for `Uvicorn running on http://127.0.0.1:8080`.

Quick check: http://127.0.0.1:8080/docs

### 2. Start the UI

```powershell
cd D:\projects\ai-projects\millionsight-app
npm run dev
```

Open http://127.0.0.1:5173

| | |
| --- | --- |
| Bootstrap admin | `admin` / `admin123` |
| New operator | Register on the login screen, then wait for admin approval |
| Publisher | Log in with the email/password set when the affiliate was created |

Change the admin password after first login on a shared machine.

If the panel shows a fetch error, the API is not running or `VITE_API_URL` does not match it.

---

## Stop

### Stop the UI

In the `npm run dev` terminal, press **Ctrl+C**. Type `Y` if PowerShell asks to terminate the batch job.

### Stop the API

In the Uvicorn terminal, press **Ctrl+C**.

Postgres can stay running. Stop the API process; you do not need to stop PostgreSQL to shut down Millionsight.

### If a port is stuck (Windows)

```powershell
# UI
Get-NetTCPConnection -LocalPort 5173 -State Listen | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }

# API
Get-NetTCPConnection -LocalPort 8080 -State Listen | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
```

Confirm they are down:

```powershell
Get-NetTCPConnection -LocalPort 5173,8080 -State Listen -ErrorAction SilentlyContinue
```

No output means both ports are free.

### Start again later

Same two commands as **Start**. `npm install` is only needed the first time or after `package.json` changes.

---

## Production build (optional)

```powershell
cd D:\projects\ai-projects\millionsight-app
npm run build
npm run preview
```

`npm run build` runs `tsc` then Vite. Type errors fail the build.

`VITE_API_URL` is baked in at build time. Rebuild if the API host changes. The API must still be running. Preview is not a substitute for the API.

---

## First loop in the UI

1. Log in as admin.
2. **Advertisers → New** → save.
3. **Affiliates → New** → save. Password is required (at least 10 characters).
4. Open the advertiser → **Create offer**. Destination on this laptop: `http://127.0.0.1:8080/demo/landing`.
5. Open the offer → choose the affiliate → **Get link**.
6. Open the tracking URL. Confirm the landing page shows a `clickid`.
7. CPA: **Fire postback** on the demo page, then **Conversions → Approve**.
8. CPC: a valid click is already billable.
9. Check Overview, Stats, and Settlements.
10. Optional: log out and sign in as the publisher to confirm the limited tabs.

Clicks are recorded by the **API** (`/c`), not by this React app. The UI only creates the link and shows the results.

---

## Troubleshooting

| Symptom | Likely cause | What to do |
| --- | --- | --- |
| Blank panel / Failed to load | API not on 8080 | Start the server README API step |
| CORS error | Wrong UI host | Use `http://127.0.0.1:5173` |
| Login spins then error | API down | Check http://127.0.0.1:8080/api/health |
| “waiting for admin approval” | Pending operator | Admin → Users → Approve |
| Affiliate cannot log in | No password at create | Edit affiliate, set login password |
| Get link fails | Offer, affiliate, or advertiser paused | Set all three to active |
| Tracking opens but Overview stays 0 | Date filter excludes today, or click never hit `/c` | Clear dates. Open the tracking URL, do not open the raw destination first |
| CPA conversion missing | Postback not fired | Demo landing → Fire postback |
| Publisher sees operator tabs flash | Old hash | Publisher hashes are rewritten to allowed tabs |
| Theme / session lost | Theme is `localStorage`. Session is `sessionStorage` | New tab needs login again |
| Production build talks to wrong API | Stale `VITE_API_URL` | Fix `.env`, `npm run build` again |

---

## Useful URLs

| What | URL |
| --- | --- |
| UI | http://127.0.0.1:5173 |
| API | http://127.0.0.1:8080 |
| API docs | http://127.0.0.1:8080/docs |
| Health | http://127.0.0.1:8080/api/health |
| Demo landing | http://127.0.0.1:8080/demo/landing |

Hashes after login look like `http://127.0.0.1:5173/#/offers`.

---

## New developer path

1. Start API + UI using this README.
2. Complete the first loop as admin and as publisher.
3. Read `ARCHITECTURE.md` §§1–8 (roles, boot, routes, screens).
4. Use §9 when wiring a page to an API. Use server `ARCHITECTURE.md` §8 for the exact contract.
5. Run `npm run build` before you consider a UI change finished.
6. Do not commit `.env`, `node_modules/`, or `dist/`.

There is no unit-test script. Click the changed route and one neighboring route that shares the same `refresh()` data.

---

## Git

```powershell
git clone https://github.com/shivanshuy/millionsight-app.git
```

Default branch: `master`. Do not commit `node_modules/`, `dist/`, or `.env`.
