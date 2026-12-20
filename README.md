# Millionsight App

Millionsight App is the **web panel** for the Millionsight affiliate network. Operators manage advertisers, publishers, offers, tracking links, conversions, and settlements. Publishers sign in on the same site and see only their own clicks, conversions, and payouts.

The API and database live in **millionsight-server**. This repo is the React UI only.

Architecture and tooling: [ARCHITECTURE.md](./ARCHITECTURE.md)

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

`VITE_API_URL` is baked in at build time. Rebuild if the API host changes. The API must still be running.

---

## First loop in the UI

1. Log in as admin.
2. **Advertisers → New** → save.
3. **Affiliates → New** → save (set a password if they should log in).
4. Open the advertiser → **Create offer**. Destination on this laptop: `http://127.0.0.1:8080/demo/landing`.
5. Open the offer → choose the affiliate → **Get link**.
6. Open the tracking URL. Confirm the landing page shows a `clickid`.
7. CPA: **Fire postback** on the demo page, then **Conversions → Approve**.
8. CPC: a valid click is already billable.
9. Check Overview, Stats, and Settlements.

Clicks are recorded by the **API** (`/c`), not by this React app. The UI only creates the link and shows the results.

---

## Useful URLs

| What | URL |
| --- | --- |
| UI | http://127.0.0.1:5173 |
| API | http://127.0.0.1:8080 |
| API docs | http://127.0.0.1:8080/docs |
| Health | http://127.0.0.1:8080/api/health |
| Demo landing | http://127.0.0.1:8080/demo/landing |

---

## Git

```powershell
git clone https://github.com/shivanshuy/millionsight-app.git
```

Default branch: `master`. Do not commit `node_modules/`, `dist/`, or `.env`.
