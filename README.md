# StockSense

> **"Know what to reorder before you run out."**

StockSense is an operational multi-warehouse inventory and demand forecasting platform engineered for small-to-medium retail and e-commerce brands. It tracks real-time stock across distribution centers, manages purchase and sales order workflows, and forecasts 30-day SKU demand velocity from historical sales patterns to predict stockout dates and recommend precise reorder quantities.

---

## What It Does
- **Multi-Warehouse Stock Snapshot:** Real-time visibility into on-hand, reserved, and available stock across distribution hubs (East Coast DC & West Coast DC).
- **Immutable Stock Ledger:** Every single inventory change is an immutable, append-only record in MongoDB wrapped in transactions.
- **Statistical Demand Forecasting:** Transparent, explainable 30-day forward demand projections using 28-day baseline levels, dampened linear trends, and day-of-week seasonality with an 80% confidence interval.
- **Demand-Driven Reorder Queue:** Automatically classifies SKUs into `Critical`, `Warning`, and `Watch` replenishment tiers based on supplier lead times and projected stockout dates.
- **1-Click Purchase Order Generation:** Pre-fills supplier purchase orders with recommended quantities and destination warehouses.
- **Oversell Prevention:** Automatically reserves stock for pending orders and rejects attempts to fulfill short stock with clear HTTP 422 errors.

---

## Real Forecast Accuracy Benchmark
*Values measured via `npm run eval` using a 30-day holdout backtest window across 150 days of sales history (see [`docs/forecast-eval-report.md`](file:///c:/Projects/stocksense/docs/forecast-eval-report.md)):*

| Metric | Measured Value | Benchmark Target | Status |
|---|---|---|---|
| **Median MAPE** | **37.2%** | < 40.0% | **PASS** |
| **Mean MAPE** | **39.1%** | < 45.0% | **PASS** |
| **Mean Absolute Error (MAE)** | **1.82 units/day** | < 2.50 units/day | **PASS** |
| **Evaluated Catalog SKUs** | **40 SKUs** | 40 SKUs | **100% Complete** |

---

## Architecture Overview

```mermaid
flowchart LR
    Browser["Next.js 14+ UI (shadcn / Tailwind / Recharts)"] -->|JWT Cookie / HTTP| API["Route Handlers (/api/*)"]
    API --> Services["Domain Services (Product, Inventory, Orders, Forecasts)"]
    Services --> DB[("MongoDB Atlas (Replica Set)")]
    Services --> Engine["Statistical Forecasting Engine"]
    Engine --> DB
```

### Why a Single Next.js Monolith?
StockSense is an internal operational tool for growing teams (2–10 operators). A monolithic Next.js App Router application with unified TypeScript types and server-side route handlers eliminates distributed systems complexity, guarantees type safety across client and API, and runs cleanly with a single command.

### Why Statistical Forecasting over Deep ML / LLMs?
Retail catalogs at this scale (~40–200 SKUs) feature sparse, intermittent daily sales. Deep neural networks and LLMs overfit or hallucinate on sparse time series. StockSense uses a transparent statistical model (28-day baseline + dampened linear slope + day-of-week seasonality) that any store owner can understand in 30 seconds.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | Next.js 14+ (App Router, Turbopack), React 19, TypeScript |
| **Database** | MongoDB 7+ (Official Node.js Driver, `$jsonSchema` validation, Multi-Document Transactions) |
| **Styling & Theme** | Tailwind CSS v4, shadcn/ui components, Duo-Tone Obsidian & Alabaster palette |
| **Data Fetching** | TanStack React Query v5 |
| **Visualizations** | Recharts (Area charts, Bar charts, Donut charts) |
| **Authentication** | `jose` JWT + `bcryptjs` password hashing in `httpOnly` secure cookies |
| **Testing** | Vitest (invariants, forecasting math, reorder logic) |

---

## Quick Start

### 1. Prerequisites
- Node.js 18+ and npm
- A MongoDB instance (pre-configured with MongoDB Atlas in `.env.local`)

### 2. Installation & Database Setup
```bash
# Clone the repository
git clone https://github.com/your-username/stocksense.git
cd stocksense

# Install dependencies
npm install --legacy-peer-deps

# Seed database with 40 SKUs, 180 days of sales history, POs, and SOs
npm run seed -- --reset
```

### 3. Start Development Server
```bash
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## Demo Credentials
StockSense includes pre-configured demo accounts. You can click the one-click login buttons on the login screen or use:

| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@stocksense.demo` | `Demo@1234` |
| **Staff** | `arjun@stocksense.demo` | `Demo@1234` |

---

## Feature Tour

### 1. Executive Dashboard (`/dashboard`)
- **Hero Split Metric Card:** Shows current month store revenue alongside a smooth area velocity chart and average sale metrics.
- **Visual Sales Trajectory:** 30-day interactive area chart with breakdown by distribution centers.
- **Stockout Risk Table:** Highlights items projected to stock out soonest with direct links to product forecast deep-dives.
- **Category Value Mix:** Donut visualization distributing inventory valuation across gear categories.

### 2. Product Catalog & Intelligence (`/products`)
- Full catalog table with SKU, category, current stock, sell price, and live urgency badges.
- Search by SKU, name, or supplier.
- **Bulk CSV Import:** Upload or paste CSV text with dry-run schema validation before inserting.

### 3. Product Forecast Deep-Dive (`/products/:id`)
- 30-day forward demand area chart with ~80% confidence interval band.
- Clear plain-language summary: *"At current pace, stock runs out in approximately 12 days (around 2026-10-14)."*
- Multi-warehouse stock level breakdown and immutable ledger history table.

### 4. Multi-Warehouse Inventory (`/inventory`)
- Per-warehouse stock snapshots (On Hand, Reserved, Available).
- Inline **"Adjust Stock"** modal requiring an audit reason (min 3 chars) which writes a `manual_adjustment` ledger entry atomically.

### 5. Purchase Orders (`/purchase-orders`)
- Status pipeline: `draft → ordered → partially_received → received → cancelled`.
- Multi-item PO creation modal with live cost calculation.
- **"Receive Restock"** modal supporting partial or full receipts that update warehouse inventory snapshots and write `purchase_receipt` ledger entries.

### 6. Sales Orders (`/sales-orders`)
- Customer order simulation reserving warehouse inventory.
- Order fulfillment and shipment.
- Strict **HTTP 422 Oversell Prevention**: if available stock is insufficient, displays an alert listing short items.

### 7. Demand-Driven Reorder Showcase (`/reorder`)
- Ranked replenishment queue categorized into `Critical`, `Warning`, and `Watch` sections.
- **"Create PO"** action: automatically pre-populates supplier, recommended order quantity rounded to the nearest 5, and the warehouse with lowest stock.

---

## Running Verification & Tests
```bash
# Run unit tests (Stock Ledger Invariant, Forecasting Math, Reorder Logic)
npm test

# Run the 30-day holdout forecast accuracy evaluation
npm run eval

# Test production build
npm run build
```

---

## Deliverables & Documentation
- [Architecture Specification](file:///c:/Projects/stocksense/docs/architecture.md)
- [Design System Guide](file:///c:/Projects/stocksense/docs/design-system.md)
- [Forecasting Evaluation Report](file:///c:/Projects/stocksense/docs/forecast-eval-report.md)
- [3-Minute Demo Walkthrough Script](file:///c:/Projects/stocksense/docs/demo-script.md)
- [Upwork Portfolio Case Study](file:///c:/Projects/stocksense/docs/case-study.md)
- [QA & Verification Checklist](file:///c:/Projects/stocksense/docs/qa-checklist.md)
- [Architectural Decisions Log](file:///c:/Projects/stocksense/docs/DECISIONS.md)
- [Engineering Handoff Document](file:///c:/Projects/stocksense/docs/HANDOFF.md)

---

## License
MIT License. Northwind Outfitters is a fictional demonstration brand. All demo data is synthetically generated.
