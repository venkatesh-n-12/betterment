# Betterment AI — Full-Stack Architecture & Handoff README

> **Purpose:** Complete technical reference for the **Betterment AI** full-stack web application (React + Vite + TypeScript frontend, Express 5 + SQLite + Supabase Auth backend, NewsData.io live finance news, personalized trade engine, and optional LLM/market data API integrations). Written so another AI assistant (e.g., Claude) or engineer can immediately understand the entire codebase, continue development, or debug without guessing.
>
> **Security Note:** No real API keys or secrets are included in this file. All live credentials are stored strictly server-side inside the gitignored `server/secrets/` directory.

---

## 1. Project Overview

**Betterment AI** is an institutional-style digital investment and financial planning platform localized for **India (default — `₹` INR, NSE/BSE, NIFTY 50, SENSEX, SEBI guidelines)** with instant switching to **Global (`$` USD, NYSE/NASDAQ, S&P 500, SEC/FINRA guidelines)**.

### Core Capabilities
1. **Strict Role-Based Authentication (`user` | `admin`):**
   - Backed by **Supabase Auth (GoTrue)** with server-controlled role enforcement (`app_metadata.role`).
   - Passwordless demo access and role-elevation switchers are **disabled/removed**—wrong passwords or unknown emails return `401`, and role mismatches return `403`.
   - Backend issues its own HMAC-SHA256 JWT (`Authorization: Bearer <token>`) valid for 7 days.
2. **3-Step New User Financial Onboarding Wizard:**
   - Triggered automatically when a new `user` signs up (and re-openable anytime from the dashboard via **Recalibrate Trades & Profile**).
   - Captures age, target retirement age, corpus goal, monthly/initial investment range, risk tolerance (`Conservative` | `Balanced` | `Aggressive`), investment horizon (`Short-Term` | `Long-Term` | `Both`), and multi-select goals.
   - Persisted to both **Supabase Auth `user_metadata.financial_profile`** and **local SQLite `financial_profiles`**.
3. **Personalized Trade Recommendation & Execution Engine:**
   - Immediately after login, users see a **Recommended Trades Tailored to Your Profile** section dynamically sized to their budget, risk tolerance, horizon, years to retirement, and goals.
   - Supports one-click **Execute Trade** (single order) and **Execute Full Personalized Plan** (batch fill), writing real orders into SQLite `trade_orders` and updating weighted-average positions in `holdings`.
4. **Live Day-to-Day Financial News & AI Analysis (`NewsData.io`):**
   - `GET /api/news?region=india|global` fetches live financial news from **NewsData.io** (`/api/1/latest`) with a 5-minute server cache, PR-spam filtering, headline deduplication, real publisher names, sentiment scoring, market impact scoring (`1–10`), and ticker mapping.
   - Clicking **Analyze & Advise** opens a slide-over drawer that calls `POST /api/ai/analyze-news`, tailoring the impact breakdown to the user's profile and holdings (uses Gemini/OpenAI if configured, otherwise quantitative fallback).
   - Interactive **Ask Betterment AI** chat calls `POST /api/ai/chat`.
5. **Admin Portal:**
   - Overview KPIs (active clients, datasets analyzed, compliance alerts, system health).
   - Drag-and-drop dataset ingestion (`.csv`, `.xlsx`, `.pdf`, `.json`) with animated 3-step processing pipeline (`Parsing -> Anomaly Detection -> Feedback Generation`) and **Publish Feedback to Users** persisted in SQLite.
   - **External API Keys** management panel to save/mask `NEWSDATA_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, and `MARKET_DATA_API_KEY` (`alphavantage` / `finnhub`) directly on the backend.

---

## 2. Tech Stack

| Layer | Technology | Version (from `package.json`) |
| --- | --- | --- |
| Frontend Framework | React + TypeScript | `react ^18.3.1`, `typescript ~5.6.2` |
| Bundler / Dev Server | Vite | `vite ^6.0.5` (proxies `/api` → `http://127.0.0.1:4000`) |
| Styling | Tailwind CSS (class-based dark mode) | `tailwindcss ^3.4.17` |
| Charts & Motion | Recharts, Framer Motion, Lucide React | `recharts ^2.15.0`, `framer-motion ^11.15.0`, `lucide-react ^0.469.0` |
| Backend Runtime | Node.js ESM (`"type": "module"`) + Express | `express ^5.3.0`, `cors ^2.8.6`, `dotenv ^18.0.10` |
| Local Database | Built-in Node SQLite (`node:sqlite` `DatabaseSync`) | Stored at `server/data/betterment.db` (WAL mode) |
| Auth & Cloud Sync | Supabase Auth (GoTrue) + optional REST mirror | Accessed strictly server-side via `fetch` |
| Live News Provider | NewsData.io API (`/api/1/latest`) | Server-side key in `server/secrets/api_keys.env` |
| Optional AI / Market APIs | Gemini 2.0 Flash / OpenAI `gpt-4o-mini` / Alpha Vantage / Finnhub | Configured via Admin UI or `server/.env` |
| Dev Orchestration | `concurrently` | `^10.1.0` |

> **Node Requirement:** Uses built-in `node:sqlite` (`DatabaseSync`), which requires a modern Node.js version that supports `node:sqlite` (developed on Node v26.8.1).

---

## 3. Directory & File Structure

```text
betterment/
├── .gitignore                        # Ignores node_modules, dist, .env*, server/secrets/, server/data/, *.db
├── index.html                        # Loads Plus Jakarta Sans & Inter fonts; defaults <html class="dark">
├── package.json                      # Scripts & dependencies (ESM)
├── postcss.config.js
├── tailwind.config.js                # darkMode: 'class', custom institutional colors
├── tsconfig.json
├── vite.config.ts                    # Dev proxy: /api -> http://127.0.0.1:4000
│
├── server/                           # Express 5 + SQLite + Supabase backend
│   ├── .env.example                  # Template for PORT, JWT_SECRET, optional API keys
│   ├── auth.js                       # HMAC-SHA256 JWT sign/verify + requireAuth / requireAdmin middleware
│   ├── db.js                         # SQLite schema init (WAL mode), scrypt hashing helpers, seed data
│   ├── index.js                      # Main Express server & all /api/* routes (port 4000)
│   ├── data/                         # [gitignored] Runtime SQLite DB (betterment.db)
│   ├── secrets/                      # [gitignored] Server-only secret env files
│   │   ├── supabase.env              # SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY
│   │   └── api_keys.env              # NEWSDATA_API_KEY
│   └── services/
│       ├── aiService.js              # Gemini 2.0 Flash / OpenAI gpt-4o-mini + quantitative fallback
│       ├── configStore.js            # Loads server/secrets/api_keys.env + SQLite api_keys table; masks keys
│       ├── marketService.js          # Alpha Vantage / Finnhub quotes (60s cache) + baseline quotes
│       ├── newsService.js            # Live NewsData.io fetcher (5m cache, spam filter, sentiment/impact)
│       ├── supabaseService.js        # Supabase Auth create/verify/profile + best-effort REST table mirror
│       └── tradeEngine.js            # Goal/risk/horizon/age-driven personalized trade plan builder
│
└── src/                              # React + TypeScript frontend
    ├── main.tsx                      # Wraps <App /> in <RegionProvider>
    ├── App.tsx                       # Auth/session check (/api/auth/me), onboarding gate, role routing
    ├── index.css                     # Tailwind layers, tabular-nums, slider styles, global caret/cursor fix
    ├── vite-env.d.ts                 # Vite client types
    ├── types/index.ts                # All shared TS interfaces & union types
    ├── context/
    │   └── RegionContext.tsx         # India (default) vs Global state, persisted in localStorage
    ├── data/
    │   └── portfolioData.ts          # Market tickers, chart series, risk-based allocation slices
    ├── services/
    │   ├── apiClient.ts              # Fetch wrapper injecting Bearer JWT token for all /api/* calls
    │   ├── datasetAnalyzer.ts        # Client-side CSV/JSON/PDF/XLSX file parser for Admin pipeline
    │   └── newsService.ts            # Legacy client mock news module (no longer imported by dashboard)
    ├── utils/
    │   ├── currency.ts               # formatCurrency (en-IN / en-US), formatCompactCurrency (L/Cr / K/M)
    │   └── storage.ts                # localStorage helpers for theme, cached user/profile/feedback
    └── components/
        ├── AdminPortal.tsx           # KPIs, dataset uploader, 3-step pipeline, publish panel, API Keys UI
        ├── AppLayout.tsx             # Desktop sidebar, mobile drawer, mobile bottom nav, header bar
        ├── AuthScreen.tsx            # Split-screen login/signup, role selector, ticker tape, theme/region
        ├── BrandLogo.tsx             # Geometric SVG mark + Betterment AI wordmark
        ├── NewsAdvisorDrawer.tsx     # Slide-over news analysis calling POST /api/ai/analyze-news
        ├── OnboardingWizard.tsx      # 3-step animated financial onboarding wizard (India/Global presets)
        ├── RegionSwitcher.tsx        # India (₹ INR) | Global ($ USD) segmented toggle
        └── UserDashboard.tsx         # Personalized trades, order ledger, charts, feedback, live news & chat
```

---

## 4. Quick Start & Scripts

```powershell
# Install dependencies (if fresh clone)
npm install

# Start both Express API (127.0.0.1:4000) and Vite dev server (localhost:5173)
npm run dev

# Individual scripts
npm run dev:server   # Runs: node server/index.js
npm run dev:client   # Runs: vite
npm run build        # Runs: tsc -b && vite build (outputs to dist/)
npm run preview      # Previews built dist/
npm run start        # Serves API + built dist/ from Express on PORT (default 4000)
```

---

## 5. Environment Variables & Secret Storage

All secrets live server-side and are excluded from Git via `.gitignore`.

### A. `server/secrets/supabase.env` (gitignored)
Loaded by `server/services/supabaseService.js` via `dotenv.config({ path, override: true })`:
```env
SUPABASE_URL=https://<your-project-ref>.supabase.co
SUPABASE_PUBLISHABLE_KEY=<your-sb_publishable_key>
SUPABASE_SECRET_KEY=<your-sb_secret_key>
```

### B. `server/secrets/api_keys.env` (gitignored)
Loaded by `server/services/configStore.js`:
```env
NEWSDATA_API_KEY=<your-newsdata-io-key>
```

### C. Optional `server/.env` (or root `.env`) — see `server/.env.example`
```env
PORT=4000
JWT_SECRET=<strong-random-secret>
GEMINI_API_KEY=
OPENAI_API_KEY=
NEWS_API_KEY=
MARKET_DATA_API_KEY=
MARKET_DATA_PROVIDER=alphavantage   # or finnhub
```

> **Key Resolution Priority (`configStore.js`):**
> 1. SQLite `api_keys` table (saved via Admin Portal UI)
> 2. `process.env` (loaded from `server/secrets/api_keys.env` or `.env`)
>
> All keys returned by `GET /api/settings/api-keys` are masked (e.g., `pub_••••8d93`). No secret key is ever placed in `src/` or prefixed with `VITE_`.

---

## 6. Database Schemas

### A. Local SQLite (`server/data/betterment.db`, managed by `server/db.js`)
- **`users`**: `id` (PK), `name`, `email` (UNIQUE), `password_hash`, `role` (`'user'|'admin'`), `created_at`, `last_login`
  - Stores UUID mirrored from Supabase Auth with `password_hash = 'SUPABASE_AUTH_MANAGED'` (no plaintext passwords).
- **`financial_profiles`**: `user_id` (PK, FK → `users.id`), `age`, `target_retirement_age`, `retirement_goal_amount`, `investment_min`, `investment_max`, `investment_frequency`, `risk_tolerance`, `goal_horizon`, `selected_goals_json`, `onboarding_completed`, `created_at`, `updated_at`
- **`holdings`**: `id` (PK), `user_id` (FK), `region` (`'india'|'global'`), `symbol`, `name`, `asset_class`, `quantity`, `avg_price`, `updated_at` (`UNIQUE(user_id, region, symbol)`)
- **`trade_orders`**: `id` (PK), `user_id` (FK), `region`, `symbol`, `name`, `side` (`'BUY'|'SELL'`), `order_type`, `quantity`, `price`, `total_amount`, `rationale`, `goal_tag`, `status` (`'FILLED'`), `created_at`
- **`admin_feedback`**: `id` (PK), `title`, `summary`, `recommendation`, `category`, `priority`, `impact_estimate`, `affected_asset`, `dataset_name`, `published_at`, `published_by` (seeded with 3 India-default insights on first boot)
- **`dataset_records`**: `id` (PK), `file_name`, `file_size`, `file_type`, `records_processed`, `anomalies_detected`, `insights_generated`, `uploaded_at`, `status` (seeded with 3 dataset logs on first boot)
- **`api_keys`**: `key_name` (PK), `key_value`, `updated_at`

### B. Remote Supabase Project
- **Supabase Auth (`/auth/v1/` — active & working):**
  - Stores registered users, bcrypt/GoTrue password hashes, server-controlled `app_metadata.role` (`user` | `admin`), `user_metadata.full_name`, `region_mode`, `currency`, and `user_metadata.financial_profile`.
- **Supabase Custom `public` REST Tables (schema already exists; best-effort mirrored):**
  - `public.users` (`id`, `full_name`, `email`, `password_hash`, `role`, `region_mode`, `currency`, `is_active`, `last_login_at`, `created_at`, `updated_at`)
  - `public.login_audit_logs` (`id`, `user_id`, `email_attempted`, `login_status`, `ip_address`, `created_at`)
  - `public.user_onboarding_profiles` (`id`, `user_id`, `current_age`, `target_retirement_age`, `corpus_goal`, `monthly_investment_tier`, `investment_horizon`, `risk_tolerance`, `updated_at`)
  - **Important:** When probed earlier, `/rest/v1/*` returned `403 permission denied` for `service_role`. To enable mirroring into those 3 custom tables, run this once in the Supabase SQL Editor:
    ```sql
    GRANT USAGE ON SCHEMA public TO service_role;
    GRANT ALL ON TABLE public.users, public.login_audit_logs, public.user_onboarding_profiles TO service_role;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
    ```

---

## 7. Backend REST API Reference (`server/index.js`)

Base URL in dev: `http://127.0.0.1:4000` (proxied at `/api/*` by Vite).

### System & Auth
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns `{ ok, timestamp, authStore, providers }` |
| `POST` | `/api/auth/signup` | Public | Body: `{ name, email, password, role, region }`. Creates user in Supabase Auth, mirrors UUID to SQLite, returns `201 { token, user, financialProfile: null }`. Duplicate email → `409`. |
| `POST` | `/api/auth/signin` | Public | Body: `{ email, password, role }`. Strictly verifies password via Supabase GoTrue (`401` on wrong password/unknown email) and verifies `app_metadata.role === role` (`403` on mismatch). Logs audit attempt. Returns `{ token, user, financialProfile }`. |
| `POST` | `/api/auth/demo` | Public | **Disabled** — always returns `403`. |
| `GET` | `/api/auth/me` | Bearer JWT | Returns current `{ user, financialProfile }`. Used on app startup to validate stored token. |

### Profile, Personalized Trades & Portfolio
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/profile` | Bearer JWT | Returns `{ profile }` from SQLite. |
| `PUT` | `/api/profile` | Bearer JWT | Upserts onboarding profile to SQLite and Supabase `user_metadata` (+ best-effort REST mirror). Returns `{ profile }`. |
| `GET` | `/api/trades/recommendations?region=india\|global` | Bearer JWT | Generates personalized trade plan (`deployBudget`, `riskTolerance`, `goalHorizon`, `yearsToRetire`, `recommendations[]`). |
| `POST` | `/api/trades/execute` | Bearer JWT | Body: `{ region, trades: [...] }`. Inserts filled orders into `trade_orders` and updates weighted-average `holdings`. Returns `201 { executedCount, orders }`. |
| `GET` | `/api/portfolio?region=india\|global` | Bearer JWT | Returns `{ region, marketSource, investedTotal, holdings[], orders[] }` enriched with live/baseline prices. |

### Live News & AI Advisor
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/news?region=india\|global&refresh=true?` | Public | Fetches live finance news from **NewsData.io** (5-min cache unless `refresh=true`). Returns `{ provider, articles[] }`. |
| `POST` | `/api/ai/analyze-news` | Bearer JWT | Body: `{ article, region }`. Analyzes news against user's profile & holdings via Gemini/OpenAI if configured, else returns article's quantitative impact analysis. |
| `POST` | `/api/ai/chat` | Bearer JWT | Body: `{ question, region }`. Replies using Gemini 2.0 Flash / OpenAI `gpt-4o-mini` grounded in user profile, executed holdings, and live news (or quantitative fallback). |

### Admin, Feedback & API Keys
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/feedback` | Public | Lists published `admin_feedback` rows newest first. |
| `GET` | `/api/admin/overview` | Admin JWT | Returns `{ totalClients, datasets, feedback, apiKeysStatus }`. |
| `POST` | `/api/admin/publish` | Admin JWT | Body: `{ record, insights[] }`. Persists uploaded dataset record and published feedback rows in SQLite. |
| `DELETE` | `/api/admin/feedback/:id` | Admin JWT | Deletes a published insight. |
| `GET` | `/api/settings/api-keys` | Bearer JWT | Returns masked key status & active provider summary. |
| `PUT` | `/api/settings/api-keys` | Admin JWT | Saves provided keys (`NEWSDATA_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `NEWS_API_KEY`, `MARKET_DATA_API_KEY`, `MARKET_DATA_PROVIDER`) to SQLite `api_keys`. |

---

## 8. Personalization & Trade Engine Logic (`server/services/tradeEngine.js`)

The engine translates a user's `UserFinancialProfile` + active `region` into concrete orders summing to 100% of their budget (`mid = round((min + max) / 2)`):
- **India Instruments (`country=in`):** `NIFTYBEES.NS`, `RELIANCE.NS`, `TCS.NS`, `HDFCBANK.NS`, `MID150BEES.NS`, `GOLDBEES.NS`, `LIQUIDBEES.NS`
- **Global Instruments (`country=us`):** `SPY`, `AAPL`, `MSFT`, `QQQ`, `BND`, `SGOV`, `GLD`
- **Weight Adjustments:**
  - Base weights selected from `riskTolerance` (`Conservative`, `Balanced`, `Aggressive`).
  - `Short-Term` horizon boosts liquidity/debt/gold hedges (`LIQUIDBEES.NS` / `SGOV` / `BND`).
  - `Long-Term` horizon with `yearsToRetire >= 15` boosts growth ETFs (`MID150BEES.NS` / `QQQ`).
  - Short-term goal tags (`Emergency Fund`, `Home Down Payment`, `Travel`) ensure a dedicated liquidity reserve trade.
- **Currency Conversion Guard:** If a profile saved in INR (`min >= 4000`) is viewed in Global mode, budget divides by `84` (and vice versa).

---

## 9. Frontend Design System & Client State

### Palette & Typography (`tailwind.config.js`, `src/index.css`)
- **Dark mode default** (`<html class="dark">`) with light mode toggle:
  - Background: `#0B1120` | Surface: `#111827` | Elevated: `#161F31` | Border: `#1F2937`
  - Positive / Bullish: `#10B981` | Risk / Bearish: `#EF4444` | AI Accent: `#3B82F6`
- Font: `Plus Jakarta Sans`, `Inter`, with `.tabular-nums` on financial figures.
- **Global Caret/Cursor Fix (`src/index.css`):** Sets `caret-color: transparent; user-select: none; cursor: default;` on `html, body` so clicking non-editable UI elements never shows a blinking text caret or I-beam cursor; restores `caret-color: auto; user-select: text; cursor: text;` strictly on editable `input`s, `textarea`s, and `[contenteditable="true"]`.
- **Responsive Layout:** Fixed 256px sidebar on desktop (`lg:`), slide-out drawer + fixed bottom nav bar on mobile, and `min-w-0` on grid/flex containers holding scrollable tables/charts to prevent `390px` horizontal overflow.

### Client `localStorage` Keys
| Key | Owner | Purpose |
| --- | --- | --- |
| `betterment_auth_token` | `apiClient.ts` | Signed JWT sent in `Authorization: Bearer` header |
| `betterment_auth_user` | `utils/storage.ts` | Cached user display object (re-verified via `/api/auth/me` on load) |
| `user_financial_profile` | `utils/storage.ts` | Normalized onboarding profile JSON (synced with backend) |
| `betterment_published_feedback` | `utils/storage.ts` | Initial fallback seed feedback |
| `betterment_dataset_history` | `utils/storage.ts` | Initial fallback seed dataset log |
| `betterment_theme` | `utils/storage.ts` | `'dark'` or `'light'` |
| `betterment_region` | `RegionContext.tsx` | `'india'` (default) or `'global'` |

---

## 10. Current Status, Known Limitations & Suggested Next Steps

### Verified
- `npm run build` (`tsc -b && vite build`) passes cleanly with 0 TypeScript errors.
- Live **Supabase Auth** verified end-to-end: signup (`201`), wrong password rejected (`401`), unknown email rejected (`401`), unauthorized role rejected (`403`), demo login blocked (`403`), valid login (`200`), profile saved & restored across logins.
- Live **NewsData.io** verified end-to-end for both `india` and `global` regions with 5-minute caching.
- Trade recommendation, execution, holdings update, and AI chat fallback verified end-to-end.

### Known Limitations / Next Steps
1. **Custom Supabase `public` tables need `GRANT`:** Currently `public.users`, `public.login_audit_logs`, and `public.user_onboarding_profiles` return `403` to `service_role` until the SQL `GRANT` snippet in Section 6B is run in Supabase.
2. **Holdings/Orders are local SQLite:** Executed trades and positions are persisted in `server/data/betterment.db`. Next upgrade: migrate `holdings`, `trade_orders`, `admin_feedback`, and `dataset_records` to Supabase Postgres for multi-device persistence.
3. **Simulated Portfolio Chart Series:** The historical area chart baseline (`src/data/portfolioData.ts`) uses static regional series with executed trades added on top of the latest point. Next upgrade: compute time-series equity curves from real historical prices and order timestamps.
4. **LLM & Market Data Keys Optional:** `GEMINI_API_KEY`, `OPENAI_API_KEY`, and `MARKET_DATA_API_KEY` are not yet set, so AI chat uses quantitative fallback and stock prices use institutional baseline quotes until keys are added via Admin → **API Keys** or `server/.env`.
5. **Admin Dataset Upload is client-parsed:** `src/services/datasetAnalyzer.ts` parses uploaded `.csv`/`.json` metadata client-side and sends structured insights to `POST /api/admin/publish`.
6. **Legacy File:** `src/services/newsService.ts` is unused since the dashboard switched to live `GET /api/news` (NewsData.io) and can be deleted safely.
7. **Bundle Size Warning:** Vite emits a `> 500 kB` chunk warning due to Recharts + Framer Motion; can be reduced with `React.lazy` or `manualChunks`.
8. **Production `JWT_SECRET`:** Set a strong `JWT_SECRET` in `server/.env` before deploying (currently falls back to a dev default string in `server/auth.js`).
