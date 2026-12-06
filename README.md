# SwitchPrice — Nintendo eShop Price Tracker (US & Philippines)

Full-stack Nintendo Switch & Switch 2 eShop price comparison and historical tracking platform comparing official **United States (`USD`)** and **Philippines (`PHP`)** regional prices.

---

## Architecture & Tech Stack

| Layer | Technology |
|---|---|
| **Frontend (`apps/web`)** | React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query, Recharts, React Router |
| **Backend (`apps/api`)** | Node.js, Express, TypeScript, Zod v4, Helmet, CORS, Express Rate Limit |
| **Database** | PostgreSQL + Prisma ORM (`apps/api/prisma/schema.prisma`) |
| **Authentication** | Better Auth (HttpOnly cookies, scrypt password hashing, server-side session invalidation) |
| **Background Workers** | Redis + BullMQ (`apps/api/src/worker.ts`) |
| **Email & FX Services** | Resend (price drop emails) + ExchangeRate-API (live `USD → PHP` conversion) |
| **Shared Logic (`packages/shared`)** | Shared TypeScript types, regional comparison math, deal score evaluator |

### Verified Official Data Sources
- **US Catalog:** Nintendo.com Algolia index (`store_game_en_us`)
- **Philippines Catalog:** Nintendo PH official software search (`search.nintendo.jp/nintendo_soft_ph/search.json`)
- **Real-Time Prices (US & PH):** Nintendo official eShop pricing API (`api.ec.nintendo.com/v1/price?country=US|PH`)
- **Exchange Rate (`USD → PHP`):** ExchangeRate-API (`open.er-api.com` / `v6.exchangerate-api.com`)

Original store prices in `USD` and `PHP` are always preserved separately from currency conversions.

---

## Local Development Setup

### 1. Prerequisites
- Node.js `>= 20`
- PostgreSQL `>= 15`
- Redis `>= 7` *(optional for running API + UI locally; required for the BullMQ background worker)*

### 2. Install Dependencies & Generate Prisma Client
```bash
npm install
npm run db:generate
```
*(On Windows PowerShell with restricted execution policy, replace `npm` with `npm.cmd`.)*

### 3. Configure Environment Variables
Copy `.env.example` to `.env` and `apps/api/.env`, then fill in your local values:
```bash
cp .env.example .env
cp .env.example apps/api/.env
```
Key variables:
- `DATABASE_URL` — PostgreSQL connection string
- `REDIS_URL` — Redis connection string (must include authentication password in production)
- `BETTER_AUTH_SECRET` — 32+ character cryptographically random secret
- `BETTER_AUTH_URL` — Backend public URL (e.g. `http://localhost:4000`)
- `CORS_ORIGIN` — Frontend public URL (e.g. `http://localhost:5173`)
- `RESEND_API_KEY` & `EMAIL_FROM` — Optional for email delivery
- `EXCHANGE_RATE_API_KEY` — Optional (falls back to free `open.er-api.com`)

### 4. Run Database Migrations & Sync Live Nintendo eShop Data
```bash
npm --workspace=@ns-price/api run db:migrate:deploy
npm run sync:eshop
```

### 5. Run the Application
Start each service in its own terminal:
```bash
# Terminal 1: Express REST API (http://localhost:4000)
npm run dev:api

# Terminal 2: React Vite Frontend (http://localhost:5173)
npm run dev:web

# Terminal 3 (optional, requires Redis): BullMQ Background Worker
npm run dev:worker
```

---

## Testing & Security Checks

```bash
# Typecheck all 3 workspaces (shared, api, web)
npm run typecheck

# Run unit, provider, worker, alert, and cross-account IDOR/isolation security tests
npm run test

# Production build across all workspaces
npm run build

# Dependency security audit
npm audit
```

### Security Highlights
- **Zero tokens/PII in browser storage:** Sessions use HttpOnly, SameSite=Lax, Secure (production) cookies managed by Better Auth with immediate server-side revocation on logout.
- **Strict data isolation (IDOR-proof):** Every wishlist, alert, notification, and preference query/mutation scopes atomically to the server-verified `req.authUser.id`.
- **Mass-assignment & SSRF protection:** Strict Zod `.strict()` schemas on all write routes; explicit HTTPS hostname allowlist on all outbound eShop/FX requests.
- **Hardened HTTP & logs:** Helmet CSP/HSTS/X-Frame-Options/noSniff, strict CORS allowlist, multi-tier rate limiters, disabled production source maps, and credential-redacting logs.

---

## Production Deployment

### Frontend (Vercel)
1. Import this repository in Vercel and set **Root Directory** to `apps/web`.
2. Build Command: `npm run build --workspace=@ns-price/shared && npm run build --workspace=@ns-price/web`
3. Output Directory: `dist`
4. Set Environment Variable: `VITE_API_BASE_URL=https://<your-railway-api-domain>/api`
5. Security headers (CSP, HSTS, X-Frame-Options, Referrer-Policy) are preconfigured in `apps/web/vercel.json`.

### Backend API, Background Worker, PostgreSQL & Redis (Railway)
1. Provision **PostgreSQL** and **Redis** services in your Railway project.
2. Deploy **Service 1 (API)** from this repo (uses `railway.toml` to run migrations + `start`).
3. Deploy **Service 2 (Worker)** from the same repo with custom Start Command:
   ```bash
   npm --workspace=@ns-price/api run start:worker
   ```
4. Configure shared production environment variables (`NODE_ENV=production`, `DATABASE_URL`, `REDIS_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `CORS_ORIGIN`, `RESEND_API_KEY`, `EMAIL_FROM`).
