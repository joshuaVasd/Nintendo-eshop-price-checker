# SwitchPrice — Nintendo eShop Price Tracker (US & Philippines)

**SwitchPrice** is a full-stack Nintendo Switch & Nintendo Switch 2 eShop price comparison and tracking website built specifically to compare official **United States (`USD`)** and **Philippines (`PHP`)** digital store prices.

---

## How to Use the Website

### 1. Explore Deals on the Dashboard (`/`)
Open the homepage to get an instant overview of the US & Philippine eShop market:
- **Top Summary Bar:** View the number of active deals, the live **USD → PHP** exchange rate, and how many tracked games are cheaper in **PH** vs. **US**.
- **Featured Deals & Biggest Discounts:** Jump straight to the steepest active sales.
- **Lowest Prices:** Find the cheapest Switch titles across both stores.
- **Recently Updated & Popular Games:** See freshly verified listings and top titles.
- **Upcoming Sale Opportunities:** Spot currently full-price games that historically go on sale so you can set price alerts ahead of time.

Every game card shows the cover art, active discount badge (`-XX%`), both **US (`USD`)** and **PH (`PHP`)** store prices side-by-side (with converted estimates clearly labeled `≈`), a **Cheaper in PH / US** badge, the **Deal Score**, sale countdown, and last update time.

---

### 2. Search & Filter Games (`/games`)
Use the **Browse** page (or the top search bar from any page) to narrow down the catalog:
- **Search** by game title, publisher, or genre.
- **Filter** by:
  - Store region availability (`All`, `US`, `PH`)
  - **Cheapest Region** (`Philippines (PHP)` or `United States (USD)`)
  - **Currently discounted**, **Free games only**, **Available in both US & PH**, and **At historical lowest price**
  - **Games Under Price** (set a budget cap in either `₱ PHP` or `$ USD`)
  - **Minimum Discount %** (`20%+`, `30%+`, `50%+`, `70%+`) and **Genre**
- **Sort** by Price (Low → High / High → Low), Highest Discount, Recently Updated, Alphabetical, Biggest Price Difference, or Cheapest Region.

---

### 3. Compare US vs. Philippines Prices (`/compare`)
Go to **US vs PH** to open the side-by-side regional comparison matrix:
- Original store prices in **`USD`** and **`PHP`** are always preserved and never overwritten.
- Toggle **Show / Hide Converted Equivalents** to see what the US price equals in Philippine Pesos at the latest live exchange rate.
- Filter to **Cheaper in Philippines**, **Cheaper in United States**, or **Listed in both regions only**.
- Single-region titles are explicitly marked **`US Only`** or **`PH Only`** (`Unlisted` in the other region).

---

### 4. Inspect Game Details, Price History, & Deal Scores (`/games/:id` & `/history`)
Click any game to view its full details page:
- **Regional Price Comparison Table:** Shows exact original price, current price, discount %, availability, converted estimate, and how much you save in PHP/USD by picking the cheaper storefront.
- **Interactive Price History Chart:**
  - Switch between **US (`USD`)** and **PH (`PHP`)** price timelines.
  - Filter by **7D**, **30D**, **3M**, **6M**, **1Y**, or **All** history.
  - Compare the **Current Price** against the **All-Time Lowest** (dashed green line) and **Historical Highest**.
  - If a title has fewer than 3 collected snapshots, the site explicitly labels it **Limited History** instead of fabricating fake history or arbitrary scores.
- **Deal Score:** Classifies discounts (`Excellent Deal`, `Good Deal`, `Average Discount`, `Not a Good Deal`) strictly from recorded historical prices.
- Use the **History** page (`/history`) to quickly switch between any tracked game and inspect its charts.

---

### 5. Create an Account, Save Wishlists, & Set Price Alerts
1. **Register / Sign In (`/register`, `/login`):** Create an account with your username, email, and a password (8+ characters). Your session is secured with HttpOnly server cookies.
2. **Add to Wishlist (`/wishlist`):** Click the **heart icon** on any game card or **Add to Wishlist** on a game's page to track all your favorite games and see whether US or PH is cheaper in one place.
3. **Set Regional Target Price Alerts (`/alerts` or on any Game Details page):**
   - Choose **Philippines (`PHP`)** or **United States (`USD`)** — you can set separate target prices for each region on the same game.
   - Pause, resume, or delete alerts anytime from the **Alerts** page.
4. **Check Notifications (`/notifications`):** View unread target-price triggers, price drops, and new discount alerts, and mark individual or all notifications as read.
5. **Customize Settings (`/settings`):**
   - Switch between **Light Mode** and **Dark Mode** (also available via the sun/moon toggle in the top bar).
   - Set your default region (`PH` or `US`) and preferred comparison currency.
   - Enable or disable **in-website notifications**, **Resend email alerts**, **price drop alerts**, **target price alerts**, and **new discount alerts**.

---

## Verified Official Data Sources

- **US Catalog:** Nintendo.com Algolia index (`store_game_en_us`)
- **Philippines Catalog:** Nintendo PH official software search (`search.nintendo.jp/nintendo_soft_ph/search.json`)
- **Real-Time Prices (US & PH):** Nintendo official eShop pricing API (`api.ec.nintendo.com/v1/price?country=US|PH`)
- **Exchange Rate (`USD → PHP`):** ExchangeRate-API (`open.er-api.com` / `v6.exchangerate-api.com`)

---

## Local Setup & Running the Project

### Prerequisites
- Node.js `>= 20`
- PostgreSQL `>= 15`
- Redis `>= 7` *(optional for API + web locally; required for the BullMQ scheduled worker)*

### Quick Start
*(On Windows PowerShell with restricted script execution, use `npm.cmd` instead of `npm`.)*

```bash
# 1. Install dependencies & generate Prisma Client
npm install
npm run db:generate

# 2. Configure environment variables
cp .env.example .env
cp .env.example apps/api/.env
# Update DATABASE_URL (and optionally REDIS_URL / RESEND_API_KEY) in both files

# 3. Apply PostgreSQL migrations
npm --workspace=@ns-price/api run db:migrate:deploy

# 4. Sync real live US & Philippine Nintendo eShop games and prices
npm run sync:eshop

# 5. Start the servers (in separate terminals)
npm run dev:api      # Backend REST API -> http://localhost:4000
npm run dev:web      # Frontend Website -> http://localhost:5173
npm run dev:worker   # (Optional, requires Redis) BullMQ background worker
```

Open **http://localhost:5173/** in your browser.

---

## Testing, Security, & Deployment

```bash
npm run typecheck   # TypeScript check across shared, api, and web
npm run test        # Unit, provider, worker, alert, and cross-account IDOR isolation tests
npm run build       # Production build across all workspaces
npm audit           # Dependency vulnerability scan
```

### Architecture & Security Summary
- **Stack:** React 19 + TypeScript + Vite + Tailwind CSS v4 + TanStack Query + Recharts (`apps/web`), Node.js + Express + Prisma + Better Auth + Zod + Redis + BullMQ + Resend (`apps/api`), shared pricing/types (`packages/shared`).
- **Security:** HttpOnly/SameSite=Lax/Secure cookies with immediate server-side logout invalidation, scrypt password hashing, strict owner-scoped database queries (IDOR-proof), Zod `.strict()` validation, Helmet CSP/HSTS/X-Frame-Options, strict CORS allowlist, multi-tier rate limiting, outbound SSRF hostname allowlisting, and redacted logs.

### Production Deployment
- **Frontend (Vercel):** Set Root Directory to `apps/web`, Build Command to `npm run build --workspace=@ns-price/shared && npm run build --workspace=@ns-price/web`, Output Directory to `dist`, and `VITE_API_BASE_URL=https://<your-railway-api>/api`. Security headers live in `apps/web/vercel.json`.
- **Backend & Worker (Railway):** Provision PostgreSQL and Redis. Deploy the API using `railway.toml`, and deploy a second service from the same repo with Start Command `npm --workspace=@ns-price/api run start:worker` for automated scheduled price checks and email alerts.
