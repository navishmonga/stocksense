# StockSense — Implementation Plan (for AI Coding Agent)

> **Audience:** an autonomous AI coding agent that will build this project end-to-end.
> **Goal:** a polished, demo-ready MVP that doubles as an Upwork portfolio piece.
> **Rule #1:** Every decision needed to build this is already made in this document. Do **not** ask the human clarifying questions. If something is genuinely ambiguous, pick the simplest option that satisfies the acceptance criteria and record it in `docs/DECISIONS.md` (one line: decision + reason).
> **Rule #2:** Do not build anything listed under "Out of Scope" (Section 3). No gold-plating.
> **Rule #3:** The final state must run with a single `docker compose up` (or `npm run dev` against a MongoDB Atlas free cluster) and show a fully populated demo (seeded data, working forecasting engine, dashboards with real charts).

### Tooling already available in this environment — use it
- **MongoDB MCP connector** — use this during development to design and verify collections, indexes, and validation schemas, and to inspect/query data directly while building. Application runtime code still connects via the standard MongoDB Node.js driver — the MCP is for the agent's own workflow, not a runtime dependency of the shipped app.
- **shadcn MCP connector** — use this to add/generate shadcn/ui components directly into the repo (button, card, table, dialog, badge, tabs, sheet, combobox, chart wrapper, toast, skeleton, etc.) instead of hand-writing them. Keep a single consistent theme (`components.json`).
- **`ui-ux-pro-max` skill** — invoke it early, before writing any frontend code, to settle the visual design system (palette, type scale, spacing, component style) described in §15.1. Its output should be reflected in `tailwind.config.ts` and `docs/design-system.md`.
- **`shadcn` skill** and **`mongodb` skill** — follow their conventions for project setup, file layout, and query patterns; they take precedence over generic habits if they conflict with anything generic in this doc (but not over the explicit schema/API contracts in §9/§13, which are fixed).
- **`find-skills` skill** — run it once at the start of Phase 0 to check whether any other installed or available skill (e.g. for charting, testing, or deployment) would help this specific build. Log anything it surfaces in `docs/DECISIONS.md`; do not block on it.

*(I checked the current skill/plugin catalog for anything forecasting- or inventory-specific and nothing installable fits a self-contained demo — see the note at the end of this chat. The four tools above are sufficient; no further installs are required to build this MVP.)*

---

## Table of Contents
1. Product Brief (non-technical context)
2. MVP Scope — In Scope
3. Out of Scope
4. Fixed Technical Decisions
5. Architecture Overview
6. Repository Structure
7. Environment Variables
8. Domain Model & Enumerations
9. MongoDB Schema (collections, validation, indexes)
10. Forecasting Engine (the core of the product)
11. Reorder Suggestion Logic
12. Backend API Specification
13. Business Logic Rules (orders, stock movements, statuses)
14. Frontend Specification
15. Analytics & Dashboard Specification
16. Seed Data & Demo Content
17. Evaluation Harness (forecast accuracy for the portfolio)
18. Security, Reliability & Performance
19. Testing Strategy
20. Build Phases & Acceptance Criteria (work in this order)
21. Documentation & Portfolio Deliverables
22. Deployment (optional, after Phase 6)
23. Final Definition of Done Checklist

---

## 1. Product Brief (non-technical context)

**Product name:** StockSense
**Tagline:** "Know what to reorder before you run out."

**One-paragraph pitch:** StockSense is a lightweight inventory and order management system for small e-commerce and retail businesses. It tracks stock across warehouses, manages purchase and sales orders, and — its differentiator — forecasts 30-day demand per product from historical sales, flagging what's likely to stock out and suggesting exactly how much and when to reorder.

**Problem being solved:**
- Small sellers manage stock in spreadsheets with no forward visibility.
- Stockouts lose sales; overstocking ties up cash.
- Reordering is guesswork, not data-driven.

**Target customers (personas):**
| Persona | Description | What they care about |
|---|---|---|
| **Priya — Store Owner/Operator** | Runs a 2–3 person online store, ~150 SKUs | Not running out of bestsellers, not overspending on stock |
| **Arjun — Warehouse/Ops Assistant** | Receives stock, fulfills orders | Simple screens: what's low, what's arriving, what's shipping |
| **Wholesale Supplier (external, non-user)** | Receives purchase orders | Not modeled as a user in MVP — POs are just tracked, not sent |

**Fictional demo company (all seed data uses this):** **Northwind Outfitters** — a small outdoor-gear e-commerce brand selling ~40 SKUs across apparel, footwear, and camping gear, with 2 warehouses (East, West). **Never use real company names, real supplier data, or real PII anywhere.**

**Brand/UX tone:** clean, functional, "small-business SaaS" — trustworthy and calm, not flashy. Primary color a deep teal/forest tone appropriate to an outdoor brand (agent picks the exact hex via the `ui-ux-pro-max` skill in Phase 4), neutral grays, clear data density (this is an operational tool, not a marketing site — tables and numbers matter more than illustration).

**Portfolio positioning (why this project exists):** to prove the builder can ship (a) real full-stack CRUD at production quality, (b) a document database schema for an operational domain (orders, stock movements, ledgers), (c) an applied forecasting layer with an honest accuracy report (not hand-waved AI), (d) dashboards that a real operator would actually use. The README and demo must make these four points obvious within 60 seconds.

---

## 2. MVP Scope — In Scope

### 2.1 Product & Catalog Management
CRUD for products (SKU, name, category, cost price, sell price, supplier, reorder point, reorder quantity default, image URL, active/archived), category management, CSV import for bulk product creation.

### 2.2 Multi-Warehouse Inventory Tracking
Two seeded warehouses (East, West). Per-product, per-warehouse stock level. Manual stock adjustments (with reason). Low-stock and out-of-stock badges/alerts. Full **stock movement ledger** (every change is an immutable record — see §9).

### 2.3 Purchase Orders (restocking from suppliers)
Create a PO (supplier, warehouse, line items, expected date). Status pipeline: `draft → ordered → partially_received → received → cancelled`. Receiving a PO (fully or partially) increments stock and writes ledger entries.

### 2.4 Sales Orders (demo-simulated customer orders)
Create/seed sales orders (customer name, warehouse, line items). Status pipeline: `pending → fulfilled → shipped → cancelled`. Fulfilling decrements stock and writes ledger entries; fails gracefully with a clear error if insufficient stock.

### 2.5 AI/Statistical Demand Forecasting
Per-SKU 30-day forecast computed from historical daily sales using a **moving-average + trend + weekly-seasonality model** (details in §10). Produces: predicted daily/weekly demand, predicted stockout date given current stock, confidence band, and a plain-language summary line.

### 2.6 Reorder Suggestions
A ranked list of SKUs that need reordering soon, with suggested quantity and "order by" date, computed from the forecast + supplier lead time + reorder point (§11). One-click "Create PO from suggestion."

### 2.7 Dashboard & Reports
KPI cards, stock-value trend, top-moving SKUs, forecast-vs-actual chart, stockout-risk table, category mix. (Full spec §15.)

### 2.8 Settings
Company name, default lead time (days), default safety-stock days, low-stock threshold %, currency symbol.

### 2.9 Demo & Eval
Seed script (40 products, 2 warehouses, ~180 days of daily sales history, 15+ purchase orders, 30+ sales orders) and an evaluation script producing a forecast-accuracy report (backtest) for the portfolio README.

---

## 3. Out of Scope (do NOT build)

- Real Shopify/WooCommerce/Amazon integration (CSV import + seeded demo data only)
- Sending real purchase orders to suppliers (email/EDI) — POs are internal records only
- Barcode scanning hardware, label printing
- Multi-currency, multi-tenant/organizations, billing/subscriptions
- OAuth/SSO, password reset flow, email verification, 2FA
- Machine-learning model training/fine-tuning (the forecasting model is a transparent statistical method, not a trained neural net — this is a deliberate, defensible choice for an MVP; see §10)
- More than 2 warehouses, warehouse-to-warehouse transfers
- Returns/RMA workflow
- Role-based permissions beyond `admin` / `staff` (two flat roles only)
- Real-time collaborative editing, websockets/live-push (polling is sufficient)
- Mobile app; only responsive-friendly desktop web UI
- Dark mode (unless `ui-ux-pro-max` strongly recommends it as part of the design system — optional, not required)

---

## 4. Fixed Technical Decisions

| Area | Decision |
|---|---|
| Framework | **Next.js 14+ (App Router), TypeScript**, single deployable app (API routes + frontend together) |
| Database | **MongoDB** (Atlas free tier or local via Docker), accessed through the official **`mongodb`** Node.js driver (not Mongoose — keep it close to raw driver so schema validation lives in MongoDB itself; use the `mongodb` skill's conventions for connection pooling/client caching in Next.js) |
| Schema enforcement | MongoDB **JSON Schema validation** on each collection (`$jsonSchema`, `validationLevel: "moderate"`) — see §9 |
| UI components | **shadcn/ui** (generated via the shadcn MCP) on top of **Tailwind CSS**; charts via **Recharts** |
| Forms/validation | `react-hook-form` + `zod`, shared zod schemas between client and API route handlers |
| Data fetching | **TanStack Query v5** on the client calling internal `/api/*` route handlers (no separate backend service) |
| Auth | Email + password, **bcrypt**, **JWT** in an **httpOnly cookie** (not localStorage — simpler and safer for a Next.js app), 8h expiry. Roles: `admin`, `staff` |
| Forecasting | Server-side TypeScript, **no external ML service** — moving average + linear trend + day-of-week seasonality index, computed on demand and cached (details §10) |
| CSV parsing | `papaparse` (client-side preview) + server-side re-validation |
| Charts | **Recharts** wrapped in shadcn `Card` components |
| IDs | MongoDB `ObjectId` for `_id`; human-friendly sequential references generated via a `counters` collection: products `SKU-####` optional (SKU is user-entered, unique), purchase orders `PO-1001…`, sales orders `SO-1001…` |
| Timestamps | JS `Date` stored as UTC; displayed in the browser's local timezone via `date-fns` |
| Linting/format | `eslint` + `prettier`; `tsc --noEmit` in CI |
| Testing | **Vitest** for unit/service tests (forecasting math, reorder logic, stock ledger invariants) + a handful of **Playwright** smoke tests for the critical UI flow. API route handlers tested via Vitest with a `mongodb-memory-server` test database. |
| Containerization | `docker-compose.yml` with `mongo` + `app` (Next.js) services for local dev; app also runs fine directly against MongoDB Atlas with just `npm run dev` |
| CI | GitHub Actions: lint, `tsc`, unit tests, build |

---

## 5. Architecture Overview

```mermaid
flowchart LR
  U[Admin / Staff - Browser] -->|HTTPS + JWT cookie| APP

  subgraph APP [Next.js App - single deployable]
    UI[React UI - shadcn/ui] --> RQ[TanStack Query]
    RQ --> API[Route Handlers /api/*]
    API --> SVC[Service Layer]
    SVC --> DB[(MongoDB)]
    SVC --> FC[Forecasting Engine]
    FC --> DB
  end
```

**Why single-deployable:** this is an internal operations tool for a small team, not a public-facing high-scale product — a monolithic Next.js app keeps the codebase simple to build correctly in an MVP timeframe and is easy for a reviewer to run locally with one command. This tradeoff is stated explicitly in the README.

**Forecast computation lifecycle:**
1. Nightly (simulated by a manual/admin "Recompute forecasts" button + also auto-run on server start / first dashboard load if stale) the engine recomputes a forecast document per active SKU from the `stock_movements` sales history.
2. Forecasts are **cached** in a `forecasts` collection (one doc per product, overwritten each run) with a `computed_at` timestamp — the UI never computes forecasts inline on every request.
3. Reorder suggestions are derived from the cached forecasts + current stock + settings, computed on read (cheap) rather than cached.

---

## 6. Repository Structure

```
stocksense/
├── README.md
├── docker-compose.yml
├── .env.example
├── package.json
├── next.config.ts
├── tailwind.config.ts
├── components.json                # shadcn config
├── .github/workflows/ci.yml
├── docs/
│   ├── DECISIONS.md
│   ├── design-system.md           # output of ui-ux-pro-max skill
│   ├── architecture.md
│   ├── api.md
│   ├── forecast-eval-report.md    # generated by eval script
│   ├── demo-script.md
│   ├── case-study.md
│   ├── qa-checklist.md
│   └── screenshots/
├── seed/
│   ├── products.json              # 40 products
│   ├── sales-history.json         # generated, ~180 days
│   ├── purchase-orders.json
│   └── sales-orders.json
├── scripts/
│   ├── seed.ts                    # idempotent; `npm run seed -- --reset`
│   └── eval-forecast.ts           # backtest accuracy report
├── src/
│   ├── app/
│   │   ├── (public)/login/page.tsx
│   │   ├── (app)/layout.tsx                  # authenticated shell: sidebar, topbar
│   │   ├── (app)/dashboard/page.tsx
│   │   ├── (app)/products/page.tsx
│   │   ├── (app)/products/[id]/page.tsx
│   │   ├── (app)/inventory/page.tsx
│   │   ├── (app)/purchase-orders/page.tsx
│   │   ├── (app)/purchase-orders/[id]/page.tsx
│   │   ├── (app)/sales-orders/page.tsx
│   │   ├── (app)/sales-orders/[id]/page.tsx
│   │   ├── (app)/reorder/page.tsx
│   │   ├── (app)/settings/page.tsx
│   │   └── api/
│   │       ├── auth/[...]/route.ts
│   │       ├── products/route.ts + [id]/route.ts + import/route.ts
│   │       ├── warehouses/route.ts
│   │       ├── inventory/route.ts + adjust/route.ts
│   │       ├── purchase-orders/route.ts + [id]/route.ts + [id]/receive/route.ts
│   │       ├── sales-orders/route.ts + [id]/route.ts + [id]/fulfill/route.ts
│   │       ├── forecasts/route.ts + recompute/route.ts
│   │       ├── reorder-suggestions/route.ts
│   │       ├── analytics/[metric]/route.ts
│   │       └── settings/route.ts
│   ├── components/
│   │   ├── ui/                    # shadcn-generated primitives — do not hand-edit these, regenerate via MCP
│   │   ├── layout/                # Sidebar, Topbar, PageHeader
│   │   ├── products/               ├── inventory/
│   │   ├── orders/                 ├── forecast/
│   │   └── charts/                 # Recharts wrappers themed to design-system.md
│   ├── lib/
│   │   ├── mongodb.ts             # cached client per `mongodb` skill conventions
│   │   ├── auth.ts                # JWT sign/verify, session helpers
│   │   ├── zod-schemas.ts         # shared client/server validation
│   │   ├── forecasting/
│   │   │   ├── engine.ts
│   │   │   ├── backtest.ts
│   │   │   └── types.ts
│   │   ├── reorder.ts
│   │   └── format.ts              # currency, date helpers
│   ├── services/                  # DB access + business logic, one file per domain
│   │   ├── product.service.ts
│   │   ├── inventory.service.ts
│   │   ├── purchaseOrder.service.ts
│   │   ├── salesOrder.service.ts
│   │   ├── forecast.service.ts
│   │   ├── analytics.service.ts
│   │   └── settings.service.ts
│   ├── hooks/                     # TanStack Query hooks, one per resource
│   └── types/
└── tests/
    ├── unit/
    └── e2e/
```

---

## 7. Environment Variables

`.env.example`:

```env
# --- App ---
NODE_ENV=development
DEMO_MODE=true
JWT_SECRET=change-me-in-prod-please-32chars-min
JWT_EXPIRES_IN=8h

# --- Database ---
MONGODB_URI=mongodb://localhost:27017/stocksense
MONGODB_DB_NAME=stocksense

# --- Forecasting ---
FORECAST_HISTORY_DAYS=180          # how much sales history to use
FORECAST_HORIZON_DAYS=30
FORECAST_STALE_HOURS=24            # auto-recompute trigger threshold

# --- Defaults (overridable per-product/in Settings) ---
DEFAULT_LEAD_TIME_DAYS=7
DEFAULT_SAFETY_STOCK_DAYS=5
LOW_STOCK_THRESHOLD_PCT=20

# --- App-level ---
CURRENCY_SYMBOL=$
```

**Behavior rule:** if `MONGODB_URI` is unreachable at startup, the health endpoint must report `db: "down"` clearly rather than the app crashing opaquely — surface a friendly error page.

---

## 8. Domain Model & Enumerations

| Field | Allowed values |
|---|---|
| `product.category` | `apparel`, `footwear`, `camping_gear`, `accessories` |
| `product.status` | `active`, `archived` |
| `purchaseOrder.status` | `draft`, `ordered`, `partially_received`, `received`, `cancelled` |
| `salesOrder.status` | `pending`, `fulfilled`, `shipped`, `cancelled` |
| `stockMovement.type` | `purchase_receipt`, `sale`, `manual_adjustment`, `initial_stock` |
| `stockMovement.direction` | `in`, `out` |
| `user.role` | `admin`, `staff` |
| `reorderSuggestion.urgency` (computed) | `critical` (stockout within lead time), `warning` (stockout within lead time + safety stock), `watch` (below reorder point but not urgent) |
| `warehouse.code` | `EAST`, `WEST` (seeded; fixed set of 2 for MVP) |

**Color mapping (Tailwind/shadcn tokens — finalize exact values in `docs/design-system.md`):**
- Urgency: critical=red/destructive, warning=amber, watch=blue, healthy=green
- PO status: draft=slate, ordered=blue, partially_received=amber, received=green, cancelled=slate(strike-through)
- SO status: pending=amber, fulfilled=blue, shipped=green, cancelled=slate

---

## 9. MongoDB Schema (collections, validation, indexes)

Use the `mongodb` skill's conventions for applying `$jsonSchema` validators via `db.createCollection(name, {validator: {...}})` in a setup script, plus explicit index creation. Run this setup through the **MongoDB MCP** during development to confirm it applies cleanly, then commit it as `scripts/init-db.ts` (idempotent — checks `listCollections` before creating).

### `users`
```
_id, email (unique, lowercase), name, passwordHash, role, createdAt
```
Index: `{email: 1}` unique.

### `warehouses`
```
_id, code (unique: "EAST"|"WEST"), name, address, createdAt
```

### `products`
```
_id, sku (unique), name, category, description,
costPrice (number, >=0), sellPrice (number, >=0),
supplierName, supplierLeadTimeDays (number, >=0, default from settings),
reorderPoint (number, >=0),        // units; below this triggers "watch"
reorderQuantityDefault (number, >0),
imageUrl (string|null),
status ("active"|"archived"),
createdAt, updatedAt
```
Indexes: `{sku: 1}` unique, `{category: 1}`, `{status: 1}`, text index on `{name: "text", sku: "text"}` for search.

### `inventory` (current stock snapshot — one doc per product+warehouse, kept in sync by stock movements)
```
_id, productId (ref products), warehouseId (ref warehouses),
quantityOnHand (number, >=0),
quantityReserved (number, >=0, default 0),   // reserved by pending sales orders
updatedAt
```
Index: `{productId: 1, warehouseId: 1}` unique compound. `quantityAvailable = quantityOnHand - quantityReserved` is computed at read time, not stored.

### `stock_movements` (immutable ledger — append-only, source of truth for history and forecasting)
```
_id, productId, warehouseId,
type ("purchase_receipt"|"sale"|"manual_adjustment"|"initial_stock"),
direction ("in"|"out"),
quantity (number, >0),
referenceType ("purchase_order"|"sales_order"|"manual"|null),
referenceId (ObjectId|null),
reason (string|null),               // required for manual_adjustment
occurredAt (Date),                  // business date (for backdated seed history)
createdAt (Date),                   // record insertion time
createdBy (userId|"system")
```
Indexes: `{productId: 1, occurredAt: -1}` (critical for forecasting queries), `{referenceType: 1, referenceId: 1}`, `{warehouseId: 1, occurredAt: -1}`.
**Invariant enforced in the service layer (not just DB validation):** every change to `inventory.quantityOnHand` MUST be accompanied by a `stock_movements` insert in the same logical operation. Use a MongoDB **transaction** (multi-document, single replica set / Atlas supports this) wrapping the inventory update + ledger insert. Local docker-compose Mongo must run as a single-node replica set to support transactions (`command: ["--replSet", "rs0"]` + an init step — document this in `docker-compose.yml` comments).

### `purchase_orders`
```
_id, reference ("PO-1001"),
supplierName, warehouseId, status,
lineItems: [{ productId, quantityOrdered, quantityReceived (default 0), unitCost }],
expectedDate (Date|null),
notes (string|null),
createdBy, createdAt, updatedAt
```
Index: `{status: 1}`, `{reference: 1}` unique, `{warehouseId: 1}`.

### `sales_orders`
```
_id, reference ("SO-1001"),
customerName, warehouseId, status,
lineItems: [{ productId, quantity, unitPrice }],
orderedAt (Date),
createdBy, createdAt, updatedAt
```
Index: `{status: 1}`, `{reference: 1}` unique, `{warehouseId: 1}`, `{orderedAt: -1}`.

### `forecasts` (cached, overwritten per recompute — one doc per productId, global across warehouses for MVP simplicity)
```
_id, productId,
dailyAvgDemand (number),
weeklySeasonalityIndex: [number x7],   // Mon..Sun multipliers, mean ≈ 1.0
trendSlopePerDay (number),
predictedDemand30d (number),
predictedDailyDemand: [{date, expected, lower, upper}] x30,
currentStockTotal (number),            // sum across warehouses at compute time
predictedStockoutDate (Date|null),
modelConfidence ("high"|"medium"|"low"),  // based on data sufficiency, see §10.5
dataPointsUsed (number),
computedAt (Date)
```
Index: `{productId: 1}` unique, `{predictedStockoutDate: 1}`, `{computedAt: 1}`.

### `settings` (single document, fixed `_id: "singleton"`)
```
_id: "singleton", companyName, currencySymbol,
defaultLeadTimeDays, defaultSafetyStockDays, lowStockThresholdPct,
updatedAt
```

### `counters` (for human-friendly sequential references)
```
_id ("purchase_order"|"sales_order"), seq (number)
```
`findOneAndUpdate({_id: name}, {$inc: {seq: 1}}, {upsert: true, returnDocument: "after"})` → format as `PO-{1000+seq}` / `SO-{1000+seq}`.

---

## 10. Forecasting Engine (the core of the product)

**Design philosophy (state this explicitly in the README):** rather than a black-box ML model that's hard to explain or trust on 180 days of sparse SKU-level data, StockSense uses a **transparent statistical forecasting method** — the kind actually used in real inventory systems — so every prediction can be explained to a store owner in one sentence. This is a defensible, honest engineering choice for an MVP, not a limitation to apologize for.

### 10.1 Inputs
For each active product: all `stock_movements` where `type="sale"` and `direction="out"`, `occurredAt >= now - FORECAST_HISTORY_DAYS`, aggregated into a **daily time series** of quantity sold (missing days = 0, not omitted).

### 10.2 Method (`lib/forecasting/engine.ts`)
1. **Baseline level:** average daily demand over the last 28 days (`level = mean(last28)`).
2. **Trend:** linear regression slope of daily quantity over the full history window (`trendSlopePerDay`), dampened by multiplying by 0.5 to avoid over-extrapolating on noisy small-SKU data.
3. **Weekly seasonality index:** for each weekday (Mon–Sun), `index[day] = mean(sales on that weekday) / overall mean`, clipped to `[0.4, 2.5]` to avoid extreme swings from sparse data; if fewer than 4 full weeks of history exist, skip seasonality (`index = [1,1,1,1,1,1,1]`).
4. **Daily forecast for day `t` (1..30 ahead):**
   `expected[t] = max(0, (level + trendSlopePerDay * t) * seasonalityIndex[weekday(t)])`
5. **Confidence band:** compute the standard deviation of daily sales over the history window (`stdDev`); `lower[t] = max(0, expected[t] - 1.28*stdDev)`, `upper[t] = expected[t] + 1.28*stdDev` (≈80% interval, simple and explainable — state the interval width in the UI tooltip).
6. **`predictedDemand30d`** = sum of `expected[1..30]`.
7. **`predictedStockoutDate`:** walk forward day by day subtracting `expected[t]` from `currentStockTotal`; the date the running total crosses 0 (null if it doesn't within 90 days — cap the walk-forward at 90 days for performance).
8. **`dailyAvgDemand`** = `level` (for display).

### 10.3 New/low-data products
If a product has < 14 days of sales history: skip the model, use a flat forecast = `reorderQuantityDefault / 30` per day as a rough placeholder, and set `modelConfidence="low"` with a UI note "Not enough sales history yet — showing a rough estimate."

### 10.4 Recompute trigger
- Manual **"Recompute forecasts"** button (admin) → recomputes all active products synchronously if < 60 products (fine for MVP scale) and shows a progress toast.
- Auto-trigger: on dashboard/reorder page load, if the most recent `forecasts.computedAt` is older than `FORECAST_STALE_HOURS`, trigger a background recompute (fire-and-forget) and show a small "Forecasts updating…" badge; serve the stale cached data in the meantime rather than blocking the page.
- Recomputing after a new sale or PO receipt is **not** required in real time — forecasts are inherently a longer-horizon signal; do not recompute per-transaction.

### 10.5 `modelConfidence` rule
`high` if ≥ 90 days of history AND stdDev/level < 0.75 (relatively stable); `low` if < 14 days of history OR level == 0; `medium` otherwise.

### 10.6 Backtest (for the evaluation harness, §17)
`lib/forecasting/backtest.ts`: given a product's full history, hold out the last 30 days, run the model on the data before that cutoff, compare `expected[]` to actual sales in the held-out window using **MAPE** (mean absolute percentage error, with a floor to avoid divide-by-zero on zero-sale days) and **MAE**. This is what makes the "accuracy" claim in the README honest and verifiable rather than asserted.

---

## 11. Reorder Suggestion Logic

`lib/reorder.ts`, computed on read (not cached) from current `forecasts` + `inventory` + `products` + `settings`.

For each active product:
1. `currentStock` = sum of `quantityOnHand - quantityReserved` across warehouses.
2. `leadTimeDays` = `product.supplierLeadTimeDays ?? settings.defaultLeadTimeDays`.
3. `safetyStockDays` = `settings.defaultSafetyStockDays`.
4. `demandDuringLeadTime` = sum of `forecast.predictedDailyDemand[1..leadTimeDays].expected`.
5. `safetyStock` = `forecast.dailyAvgDemand * safetyStockDays`.
6. `reorderThreshold` = `demandDuringLeadTime + safetyStock`.
7. **Urgency:**
   - `critical` if `currentStock <= demandDuringLeadTime` (will stock out before a new order could even arrive if placed today)
   - `warning` if `currentStock <= reorderThreshold`
   - `watch` if `currentStock <= product.reorderPoint` (manual threshold, catches cases forecast confidence is low)
   - otherwise not included in the suggestions list
8. **Suggested order-by date** = today + `max(0, daysUntil(predictedStockoutDate) - leadTimeDays)`.
9. **Suggested quantity** = `round_up_to_nearest(max(product.reorderQuantityDefault, forecast.predictedDemand30d + safetyStock - currentStock), 5)`.
10. Sort suggestions by urgency (`critical` → `warning` → `watch`), then by soonest order-by date.

**"Create PO from suggestion"** button: pre-fills a new purchase order (supplier = `product.supplierName`, warehouse = the warehouse with lowest stock for that product, line item = suggested quantity) and opens the PO creation form for review before saving — never silently auto-creates a PO.

---

## 12. Backend API Specification

All routes under `/api`. JSON. Auth via httpOnly `token` cookie; route handlers use a shared `requireAuth()` / `requireAdmin()` helper. Errors: `{ error: string, code: string }`. `GET /api/health` → `{status, db, forecastEngineOk}`.

### Auth
| Method | Path | Notes |
|---|---|---|
| POST | `/api/auth/login` | `{email, password}` → sets cookie, returns `{user}` |
| POST | `/api/auth/logout` | clears cookie |
| GET | `/api/auth/me` | current user |

### Products
| Method | Path | Notes |
|---|---|---|
| GET | `/api/products` | query: `q, category, status, sort, page, pageSize` (default 20) → `{items, total}`. Each item includes `totalStock` (aggregated) and `urgency` (from reorder logic, cheap to compute per row) |
| GET | `/api/products/:id` | includes per-warehouse stock breakdown, recent stock movements (last 20), current forecast summary |
| POST | `/api/products` | admin only; validates unique `sku` |
| PATCH | `/api/products/:id` | admin only |
| DELETE | `/api/products/:id` | admin only; soft-delete → `status: archived` (never hard-delete if referenced by orders/movements) |
| POST | `/api/products/import` | admin only; CSV body → validates rows, returns `{created, updated, errors: [{row, message}]}`; supports dry-run via `?dryRun=true` |

### Warehouses
| GET | `/api/warehouses` | list (fixed 2 for MVP, still an endpoint for correctness) |

### Inventory
| Method | Path | Notes |
|---|---|---|
| GET | `/api/inventory` | query: `warehouseId, lowStockOnly, q` → per product+warehouse rows |
| POST | `/api/inventory/adjust` | `{productId, warehouseId, quantityDelta, reason}` → writes ledger entry (`manual_adjustment`) + updates snapshot in a transaction; `reason` required, min 3 chars |

### Purchase Orders
| Method | Path | Notes |
|---|---|---|
| GET | `/api/purchase-orders` | filters: `status, warehouseId, q`, paginated |
| GET | `/api/purchase-orders/:id` | full detail |
| POST | `/api/purchase-orders` | `{supplierName, warehouseId, lineItems:[{productId, quantityOrdered, unitCost}], expectedDate, notes}` → status `draft` |
| PATCH | `/api/purchase-orders/:id` | edit while `draft`; status transition to `ordered` (locks line items) |
| POST | `/api/purchase-orders/:id/receive` | `{lineItems:[{productId, quantityReceivedNow}]}` → validates ≤ remaining ordered qty, writes `purchase_receipt` ledger entries + updates inventory snapshot (transaction), sets status `partially_received` or `received` |
| POST | `/api/purchase-orders/:id/cancel` | only from `draft`/`ordered` |

### Sales Orders
| Method | Path | Notes |
|---|---|---|
| GET | `/api/sales-orders` | filters: `status, warehouseId, q`, paginated |
| GET | `/api/sales-orders/:id` | full detail |
| POST | `/api/sales-orders` | `{customerName, warehouseId, lineItems:[{productId, quantity, unitPrice}], orderedAt?}` → status `pending`; on create, increments `quantityReserved` (does not touch `quantityOnHand` yet) |
| POST | `/api/sales-orders/:id/fulfill` | writes `sale` ledger entries, decrements `quantityOnHand` and `quantityReserved` (transaction); **422 with a clear error** if any line item exceeds available stock — never oversell silently |
| POST | `/api/sales-orders/:id/ship` | only from `fulfilled` |
| POST | `/api/sales-orders/:id/cancel` | releases `quantityReserved` if still `pending` |

### Forecasts & Reorder
| Method | Path | Notes |
|---|---|---|
| GET | `/api/forecasts/:productId` | full forecast doc incl. 30-day series (for the chart) |
| POST | `/api/forecasts/recompute` | admin; body optional `{productIds?: []}` else all active; synchronous, returns `{updated, tookMs}` |
| GET | `/api/reorder-suggestions` | query: `urgency?` → sorted list per §11 |

### Analytics
`GET /api/analytics/overview`, `/stock-value-trend`, `/top-movers`, `/category-mix`, `/forecast-accuracy-summary` (reads the last saved eval report if present), `/stockout-risk` (top N products by soonest `predictedStockoutDate`). All accept `from`/`to`.

### Settings
`GET /api/settings`, `PUT /api/settings` (admin only).

**Authorization rules:** `staff` can view everything, manage inventory adjustments, sales orders, and receive purchase orders. `admin` additionally manages products, creates/edits purchase orders, runs CSV import, edits settings, triggers forecast recompute. 403 otherwise.

---

## 13. Business Logic Rules

### 13.1 Stock ledger invariant
No code path may modify `inventory.quantityOnHand` without a corresponding `stock_movements` insert in the same MongoDB transaction. Enforce this by **only** exposing stock changes through `inventory.service.ts::applyMovement()` — no other module writes to the `inventory` collection directly (code-review-style rule the agent must self-enforce; add a unit test that greps for direct `inventory` collection writes outside that one service function).

### 13.2 Purchase order receiving
- Partial receipt allowed per line item; `quantityReceived` accumulates; PO status becomes `received` only when every line's `quantityReceived >= quantityOrdered`, else `partially_received`.
- Receiving writes one `purchase_receipt` movement per product per receive action (not per unit).

### 13.3 Sales order fulfillment
- On **create**: reserve stock (`quantityReserved += qty`) so it's excluded from `quantityAvailable` shown elsewhere — but do not touch `quantityOnHand`.
- On **fulfill**: check `quantityOnHand - quantityReserved + qty >= 0`... more simply: check `quantityOnHand >= qty` is already guaranteed by the reservation having been accepted at create time *unless* stock was manually reduced afterward — so **re-validate at fulfill time** too, and return 422 listing exactly which line items are short.
- On **cancel** (only while `pending`): release the reservation.

### 13.4 Manual adjustment
Requires a `reason`; negative deltas cannot bring `quantityOnHand` below 0 (422 if they would).

### 13.5 Low stock / urgency badges
Product list and inventory list show a badge computed live from the current reorder-suggestion logic (§11) — do not store urgency on the product document, always compute from live data so it's never stale.

### 13.6 Reference numbering
Use the `counters` collection with `findOneAndUpdate` + `upsert` (atomic) — never compute "max existing + 1" (race-condition prone).

---

## 14. Frontend Specification

### 14.1 Global
- Before writing any component, invoke the **`ui-ux-pro-max`** skill to settle: exact color tokens (primary/accent/semantic), type scale, spacing scale, card/table density, and icon set. Write the result to `docs/design-system.md` and encode it in `tailwind.config.ts` + shadcn theme variables. All subsequent UI must follow it — no ad hoc colors.
- Use the **shadcn MCP** to add components as needed (`button, card, table, dialog, sheet, tabs, badge, dropdown-menu, select, combobox, input, textarea, form, toast/sonner, skeleton, alert, separator, avatar, progress, calendar/date-picker`) rather than hand-rolling them.
- Layout: collapsible sidebar (logo "StockSense", nav: Dashboard, Products, Inventory, Purchase Orders, Sales Orders, Reorder, Settings [admin]), topbar (page title, warehouse filter selector, user menu).
- Every data view: loading (shadcn `Skeleton`), empty state, error state with retry (via TanStack Query).
- Desktop-first (≥1280 ideal, usable at 1024); this is an ops tool used at a desk.

### 14.2 `/login`
Centered `Card`, email + password via `react-hook-form` + `zod`, error alert on failure. When `DEMO_MODE`, show two one-click demo login buttons: **Admin** (`admin@stocksense.demo` / `Demo@1234`) and **Staff** (`arjun@stocksense.demo` / `Demo@1234`).

### 14.3 `/dashboard`
KPI cards row (Total Stock Value, SKUs Below Reorder Point, Open Purchase Orders, Pending Sales Orders, 30-day Revenue [computed from fulfilled sales orders]). Below: Stock Value Trend line chart, Top Movers bar chart, Stockout Risk table (top 8, links to product), Category Mix donut.

### 14.4 `/products`
Table (shadcn `Table` + `DataTable` pattern): SKU, Name, Category badge, Total Stock, Urgency badge, Sell Price, Status. Search box, category/status filters. **"Import CSV"** button (admin) opens a `Sheet` with drag-drop upload → preview table with validation errors highlighted → confirm import. **"New Product"** button opens a `Dialog` form. Row click → `/products/:id`.

### 14.5 `/products/:id`
Header: name, SKU, status badge, Edit button (admin). Tabs: **Overview** (details form, per-warehouse stock bars), **Forecast** (30-day line chart with confidence band shading, `dailyAvgDemand`, `predictedStockoutDate` callout, confidence badge, plain-language sentence e.g. "At current pace, East warehouse stock runs out around 14 Nov."), **Stock History** (paginated ledger table), **Orders** (POs/SOs referencing this product).

### 14.6 `/inventory`
Table per product+warehouse: SKU, Name, Warehouse, On Hand, Reserved, Available, Urgency badge. Warehouse filter tabs. **"Adjust Stock"** row action → `Dialog` (delta +/-, reason required) → optimistic update + toast.

### 14.7 `/purchase-orders`
Table: Reference, Supplier, Warehouse, Status badge, Line count, Expected Date, Total Cost. Status filter tabs. **"New PO"** → form (supplier, warehouse, line items via a searchable product combobox + qty + unit cost, add/remove rows, live total). Row click → `/purchase-orders/:id` with **"Receive"** action opening a dialog listing remaining quantities per line to receive now.

### 14.8 `/sales-orders`
Same pattern as POs: table, filters, **"New SO"** (demo tool — represents an order coming in), row detail with **Fulfill** / **Ship** / **Cancel** actions and clear inline errors on insufficient stock.

### 14.9 `/reorder`
The showcase screen. Cards/table grouped by urgency (`Critical` red section, `Warning` amber section, `Watch` blue section), each row: product, current stock, predicted stockout date, suggested quantity, suggested order-by date, **"Create PO"** button (pre-fills §11). Top of page: **"Recompute forecasts"** button with last-computed timestamp and a loading state.

### 14.10 `/settings` (admin)
Form: company name, currency symbol, default lead time, default safety stock days, low-stock threshold %. Non-admins see a disabled/read-only view.

---

## 15. Analytics & Dashboard Specification

Implemented via MongoDB **aggregation pipelines** in `analytics.service.ts` (not in-app loops).

| Metric | Definition |
|---|---|
| Total stock value | Σ `quantityOnHand * costPrice` across all active products/warehouses |
| SKUs below reorder point | count of products where live urgency ≠ none |
| 30-day revenue | Σ `lineItems.quantity * lineItems.unitPrice` for sales orders `fulfilled`/`shipped` with `orderedAt` in range |
| Stock value trend | daily snapshot reconstructed from `stock_movements` (running balance × cost price) over the selected range |
| Top movers | top 10 products by total `sale` quantity in range |
| Category mix | Σ stock value grouped by `product.category` |
| Forecast accuracy | pulled from the last `docs/forecast-eval-report.md` run (MAPE/MAE), surfaced as a small card with a "last evaluated" date |
| Stockout risk | products sorted by soonest `forecasts.predictedStockoutDate`, top N |

**Dashboard layout:** 5 KPI cards → 2-column chart grid (Stock Value Trend line, Top Movers bar) → 2-column (Stockout Risk table, Category Mix donut) → small Forecast Accuracy card at the bottom linking to `/reorder`.

---

## 16. Seed Data & Demo Content

`scripts/seed.ts` — idempotent (`npm run seed`, `npm run seed -- --reset` to wipe and reseed). Also runs `init-db.ts` schema/index setup first. Compose entrypoint runs it automatically if `users` collection is empty.

### 16.1 Users (password `Demo@1234`)
| Name | Email | Role |
|---|---|---|
| Nora Admin | admin@stocksense.demo | admin |
| Arjun Patel | arjun@stocksense.demo | staff |

### 16.2 Warehouses
`EAST` — "East Coast DC, NJ"; `WEST` — "West Coast DC, CA".

### 16.3 Products (40 SKUs, `seed/products.json`)
Northwind Outfitters catalog across 4 categories:
- **apparel** (12): e.g. "Trailblazer Fleece Jacket", "Alpine Base-Layer Tee", "Summit Softshell Vest" — cost $18–45, sell $40–95
- **footwear** (8): "Ridgeline Hiking Boot", "Trail Runner Mesh Shoe" — cost $30–70, sell $70–160
- **camping_gear** (12): "2-Person Dome Tent", "Down Sleeping Bag 20°F", "Compact Camp Stove", "45L Trekking Backpack" — cost $20–120, sell $50–250
- **accessories** (8): "Merino Wool Beanie", "Insulated Steel Bottle 32oz", "Trekking Poles (Pair)" — cost $8–25, sell $18–55

Each with realistic `reorderPoint` (roughly 1–2 weeks of average demand) and `reorderQuantityDefault` (roughly 4–6 weeks of average demand), varied `supplierLeadTimeDays` (5–21).

### 16.4 Sales history (`seed/sales-history.json`, generated by a helper in `seed.ts`, ~180 days per product)
Generate synthetic daily sales per product with:
- A base daily-demand level per product (fast movers ~3–8/day, slow movers ~0.2–1/day)
- Weekly seasonality: weekend uplift ×1.3–1.6 for apparel/accessories (leisure purchases), flatter for camping_gear
- A mild upward trend for ~30% of products (growing SKUs), flat for the rest, mild decline for 2–3 (discontinuing SKUs) — this is what makes the trend component of the forecast demonstrably do something
- Random noise (Poisson-ish) so it's not suspiciously smooth
- Write as `stock_movements` with `type="sale"`, backdated `occurredAt`
- **Reserve the most recent 30 days as an implicit backtest window** — the eval script (§17) uses exactly this structure

### 16.5 Initial stock & starting ledger
For each product+warehouse, an `initial_stock` movement 180 days ago sized so that, after simulating all the sales above, current stock lands in a realistic mixed state: ~6 products intentionally end up `critical`, ~8 `warning`, ~10 `watch`, rest healthy — so the Reorder page looks realistic and non-trivial on first login without needing a live LLM call (this is pure arithmetic, deterministic).

### 16.6 Purchase orders (15+) and sales orders (30+, `seed/*.json`)
Mix of statuses across the pipeline (a few `draft`, several `ordered`, a couple `partially_received`, most historical ones `received`/`fulfilled`/`shipped`, 1–2 `cancelled`) so every status badge and every action button has something to demo.

### 16.7 Demo-scenario walkthrough to script in `docs/demo-script.md`
1. Dashboard tour — KPI cards, stockout risk table.
2. Open a **critical** product on `/reorder` → its forecast tab → explain the chart and stockout date.
3. Click **"Create PO"** from the suggestion → walk through the pre-filled form → save.
4. Go to `/purchase-orders`, open an `ordered` PO → **Receive** it (partial) → show inventory + ledger update.
5. Go to `/sales-orders`, create a new order that would **oversell** a low-stock item → show the clear 422 error.
6. `/inventory` → manual adjustment with reason → ledger entry appears.
7. Products → CSV import of 2–3 new SKUs.
8. Back to dashboard/reorder → click **"Recompute forecasts"** → show the timestamp update.

---

## 17. Evaluation Harness (portfolio proof)

`scripts/eval-forecast.ts`:
- For every active product with ≥ 60 days of history, run `lib/forecasting/backtest.ts` (§10.6): train on days `[-180, -30)`, predict `[-30, 0)`, compare to actuals.
- Compute per product: MAPE, MAE, and whether `predictedStockoutDate` (if any fell in the backtest window) was within ±3 days of the actual stockout day (if the product actually stocked out in that window in the simulation — most won't, that's fine, report N/A separately).
- Aggregate: mean MAPE across products, median MAPE (more robust to outlier low-volume SKUs), % of products with MAPE < 30%.
- Write `docs/forecast-eval-report.md`: a summary table + a per-category breakdown (camping_gear vs apparel etc. often behave differently) + 3 example charts described in text (product name, actual vs predicted numbers) + an honest "Limitations" paragraph (low-volume SKUs have high MAPE by nature; this is expected and stated, not hidden).
- Run via `npm run eval`.
- **The README must quote only numbers actually produced by this script** — never fabricate an accuracy figure.

---

## 18. Security, Reliability & Performance

**Security**
- bcrypt hashing; JWT in httpOnly, `sameSite=lax`, `secure` (in production) cookie; reject startup in `NODE_ENV=production` if `JWT_SECRET` is the default placeholder.
- All Mongo queries via the driver's parameterized filters — never string-concatenate into queries; sanitize any `$`-prefixed keys from user input before building filters (prevent NoSQL operator injection) via a small `sanitizeMongoInput()` helper used on every route handler that accepts a search/filter object.
- Zod validation on every route handler input; consistent 400 responses on failure.
- CSV import: size cap (2 MB / 2,000 rows), strict column mapping, reject unknown extensions.
- Rate limit login (simple in-memory token bucket keyed by IP is fine for a single-instance MVP; document that a real deployment would need a shared store).
- No real PII in repo; seed data fictional (`.demo` email domain).

**Reliability**
- MongoDB transactions for every stock-affecting operation (§13.1); wrap in retry-on-transient-error logic per MongoDB driver recommendations (`TransientTransactionError`, `UnknownTransactionCommitResult`).
- Idempotent seed/init scripts; health endpoint checks DB connectivity.
- Structured JSON logs (request id, route, duration, status) — no console.log-only debugging left in for production paths.

**Performance**
- Indexes as specified in §9 are mandatory, not optional — the `stock_movements` history queries and `products` search must use them (verify with `.explain()` during development via the MongoDB MCP).
- Forecast recompute is O(products), fine at 40–200 SKUs synchronously (< a few seconds); document in README that a larger catalog would move this to a background job queue — explicitly out of scope for the MVP but named as the first scaling step.

---

## 19. Testing Strategy

**Unit (Vitest)**, against `mongodb-memory-server`:
1. `forecasting.engine`: known synthetic series → expected level/trend/seasonality within tolerance; stockout date math; low-data fallback path.
2. `forecasting.backtest`: MAPE/MAE computed correctly on a hand-checked toy series.
3. `reorder`: urgency classification boundaries (critical/warning/watch/none) with crafted stock+forecast fixtures.
4. `inventory.service.applyMovement`: transaction correctness — ledger + snapshot always move together; rejects negative resulting stock.
5. `purchaseOrder.service`: partial receive accumulates correctly; status transitions; over-receiving rejected.
6. `salesOrder.service`: reservation on create, fulfill decrements correctly, oversell rejected with clear error, cancel releases reservation.
7. `counters`: concurrent increments produce unique sequential references (simulate with `Promise.all`).
8. Auth: login success/failure, role guard rejects `staff` from admin-only routes.
9. CSV import: valid rows create products, invalid rows reported with row numbers, duplicate SKUs rejected.

**E2E (Playwright, minimal but real):** login → dashboard loads → open a product forecast tab → create a PO from a reorder suggestion → receive it → confirm inventory updated on the inventory page.

**CI:** `eslint`, `tsc --noEmit`, `vitest run`, `next build` must all pass.

---

## 20. Build Phases & Acceptance Criteria

Work strictly in this order. Commit after each phase (`phase N: <summary>`). Run relevant tests before each commit.

### Phase 0 — Scaffolding & design system
Tasks: run `find-skills` for a final check; Next.js + TS project init; `docker-compose.yml` (Mongo as single-node replica set + app); `.env.example`; shadcn init via MCP with base theme; invoke `ui-ux-pro-max` and write `docs/design-system.md`; `tailwind.config.ts` reflecting it; CI workflow skeleton; `/api/health`.
**Accept when:** `docker compose up --build` starts Mongo + app; `/api/health` returns `db: "up"`; a placeholder authenticated-shell page renders using the chosen design tokens.

### Phase 1 — Data layer & auth
Tasks: `init-db.ts` (collections + `$jsonSchema` validators + indexes, verified via MongoDB MCP), all service-layer CRUD for `products`, `warehouses`, `inventory`, `users`; auth (login/logout/me, JWT cookie, role guard middleware); `counters` helper.
**Accept when:** unit tests 4 (partial, snapshot logic), 7, 8 pass; can create a product and see it via `GET /api/products`.

### Phase 2 — Orders & stock ledger
Tasks: purchase order service + routes (create, receive, cancel), sales order service + routes (create/reserve, fulfill, ship, cancel), the transactional `applyMovement()` invariant, manual adjustment endpoint.
**Accept when:** tests 4, 5, 6 pass; a full manual cycle (create PO → receive → create SO → fulfill → ship) works via API calls (e.g. a REST client script) and the ledger + inventory snapshot stay consistent; overselling and over-receiving are correctly rejected.

### Phase 3 — Forecasting & reorder engine
Tasks: `forecasting/engine.ts`, `forecasting/backtest.ts`, `reorder.ts`, `/api/forecasts/*`, `/api/reorder-suggestions`.
**Accept when:** tests 1, 2, 3 pass; against a hand-seeded product with a clear synthetic pattern, the forecast visibly reflects trend and weekly seasonality when inspected via the API response.

### Phase 4 — Frontend: shell, products, inventory
Tasks: authenticated layout (sidebar/topbar) using shadcn components from the MCP; login page; products list/detail/CSV import; inventory list + adjust dialog; loading/empty/error states everywhere.
**Accept when:** full browser flow works: log in → browse products → open a product → adjust stock → see it reflected on the inventory page.

### Phase 5 — Frontend: orders, reorder page, dashboard, settings
Tasks: PO and SO list/detail/create/receive/fulfill UI; the Reorder showcase page with urgency grouping and "Create PO" prefill; Dashboard with all charts; Settings page.
**Accept when:** the full demo-script flow in §16.7 works end to end in the browser with no console errors.

### Phase 6 — Seed data & evaluation
Tasks: `seed/products.json` (40 SKUs), sales-history generator (180 days, seasonality/trend/noise per §16.4), purchase/sales order seed sets, `scripts/eval-forecast.ts`, generated `docs/forecast-eval-report.md`.
**Accept when:** fresh `docker compose up` (empty volume) yields a fully populated, realistic demo within ~60 seconds; `npm run eval` produces the report with real numbers.

### Phase 7 — Polish, docs, portfolio assets
Tasks: UI polish pass (consistent spacing/hover/focus, keyboard accessibility on primary actions), README, architecture doc, demo script, case study, QA checklist, screenshots, final lint/test/build run, dead-code cleanup.
**Accept when:** §23 checklist fully ticked.

---

## 21. Documentation & Portfolio Deliverables

### 21.1 `README.md` structure
1. Title, tagline, CI badge
2. Screenshots (Dashboard, Product forecast tab, Reorder page)
3. "What it does" — 5 bullets
4. **Key results** table from the real `forecast-eval-report.md` (mean/median MAPE, % under 30% MAPE) — always labeled with the actual run date
5. Architecture diagram (mermaid) + one paragraph, including the explicit "why a single Next.js app / why a statistical model, not an LLM, for forecasting" reasoning
6. Tech stack table
7. Quick start (`docker compose up --build`, demo credentials)
8. Feature tour by screen
9. Forecasting design notes: method explained in plain language, confidence bands, honest limitations section
10. Testing & evaluation (how to run `npm run eval`)
11. Project structure
12. Limitations & roadmap (real e-commerce integration, background job queue for recompute at scale, warehouse transfers, returns)
13. License

### 21.2 `docs/demo-script.md`
3-minute narrated walkthrough using §16.7's 8 steps with timestamps.

### 21.3 `docs/case-study.md` (~400–600 words, Upwork-ready)
- **Headline:** "Inventory system that predicts stockouts before they happen — [X]% forecast accuracy on real sales patterns" (use only measured numbers)
- Client problem → what I built (bullets) → how the forecasting works (plain language + chart) → results (eval table + screenshot) → tech stack → why it's relevant (adapts to Shopify/WooCommerce sellers, small distributors, boutique retail) → what I can build for you (3 bullets) → CTA.
- Plus a 60-word portfolio blurb and 10 skill tags (e.g., MongoDB, Next.js, TypeScript, shadcn/ui, Demand Forecasting, Inventory Management, Time-Series Analysis, REST API Design, Data Aggregation, Dashboard Design).

### 21.4 Screenshots
`01-dashboard.png`, `02-product-forecast.png`, `03-reorder-page.png`, `04-purchase-order-receive.png`, `05-inventory.png`, `06-csv-import.png`.

---

## 22. Deployment (optional, only after Phase 7)

`docs/deploy.md` if time permits:
- **Database:** MongoDB Atlas free tier (already supports transactions on a replica set).
- **App:** Vercel (Next.js-native) or Railway/Render with the Dockerfile.
- Env vars set per §7; `DEMO_MODE=true`; note that a public demo should add a nightly `npm run seed -- --reset` cron and a visible "Demo environment — resets nightly" banner.

Deployment is **not required** for the MVP to be considered complete.

---

## 23. Final Definition of Done Checklist

**Functionality**
- [ ] `docker compose up --build` from a clean clone starts everything; demo fully populated without manual steps
- [ ] Products CRUD + CSV import work with clear validation errors
- [ ] Inventory shows accurate on-hand/reserved/available per warehouse; manual adjustments work and are ledgered
- [ ] Purchase orders: create, edit while draft, order, partially receive, fully receive, cancel — inventory and ledger stay consistent throughout
- [ ] Sales orders: create/reserve, fulfill (with correct oversell rejection), ship, cancel/release — consistent throughout
- [ ] Forecasts reflect trend and weekly seasonality visibly on seeded data; low-data products fall back gracefully
- [ ] Reorder suggestions correctly grouped by urgency with working "Create PO" prefill
- [ ] Dashboard shows all KPIs/charts from real aggregation queries
- [ ] Settings changes affect reorder calculations
- [ ] Works fully offline from any external AI API (this project has no LLM dependency at all — verify nothing accidentally required one)

**Quality**
- [ ] All unit tests + the Playwright smoke test pass; `eslint`, `tsc --noEmit`, `next build` clean; CI green
- [ ] No console errors during the full demo flow
- [ ] Loading/empty/error states on every data view
- [ ] MongoDB transactions verified to keep ledger and snapshot consistent under the test scenarios in §19
- [ ] No secrets committed; `.env.example` complete; `JWT_SECRET` guard in production

**Portfolio**
- [ ] README complete with screenshots and honest, real eval numbers
- [ ] `docs/forecast-eval-report.md`, `docs/architecture.md`, `docs/design-system.md`, `docs/demo-script.md`, `docs/case-study.md`, `docs/qa-checklist.md`, `docs/DECISIONS.md` all exist
- [ ] Case study + 60-word blurb + 10 skill tags ready to paste into Upwork

---

### Appendix A — Working agreement for the AI agent
1. Follow phases in order; small, descriptive commits.
2. Use the MongoDB MCP and shadcn MCP as your development tools throughout — don't hand-write shadcn components or guess at Mongo index behavior when you can verify both directly.
3. Prefer boring, well-understood patterns; log any added dependency not listed in §4 to `docs/DECISIONS.md` with a reason.
4. Type everything; no `any` without a comment explaining why.
5. Never let a code path bypass the stock-ledger invariant in §13.1.
6. On completion, write `docs/HANDOFF.md`: how to run, what was verified, what's pending, known limitations.

### Appendix B — Sample seed product entries (style reference)
```json
{ "sku": "APP-FLC-001", "name": "Trailblazer Fleece Jacket", "category": "apparel", "costPrice": 28, "sellPrice": 68, "supplierName": "Cascade Textiles Co.", "supplierLeadTimeDays": 10, "reorderPoint": 25, "reorderQuantityDefault": 80 }
{ "sku": "CMP-TNT-002", "name": "2-Person Dome Tent", "category": "camping_gear", "costPrice": 62, "sellPrice": 149, "supplierName": "Highland Gear Supply", "supplierLeadTimeDays": 18, "reorderPoint": 10, "reorderQuantityDefault": 30 }
{ "sku": "FTW-BOOT-004", "name": "Ridgeline Hiking Boot", "category": "footwear", "costPrice": 45, "sellPrice": 129, "supplierName": "Summit Footwear Ltd.", "supplierLeadTimeDays": 21, "reorderPoint": 15, "reorderQuantityDefault": 40 }
{ "sku": "ACC-BTL-003", "name": "Insulated Steel Bottle 32oz", "category": "accessories", "costPrice": 6, "sellPrice": 22, "supplierName": "Northline Housewares", "supplierLeadTimeDays": 7, "reorderPoint": 40, "reorderQuantityDefault": 150 }
```
