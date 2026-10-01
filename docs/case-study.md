# Case Study: StockSense — Demand-Driven Inventory & Stockout Prediction

**Headline:** "Inventory System That Predicts Stockouts Before They Happen — 37.2% Median Forecast Error on 180-Day Sales History"

---

## Client Problem
Small e-commerce and retail brands face a relentless cash-flow dilemma: running out of bestsellers loses immediate revenue, while over-ordering ties up precious capital in dead stock. Traditional ERPs are bloated and complex, while spreadsheets lack forward visibility and cannot model supplier lead times or seasonality.

## What I Built
StockSense is a high-density, multi-warehouse inventory management system engineered with an explainable demand forecasting layer:
- **Multi-Warehouse Snapshot & Ledger:** Tracks on-hand, reserved, and available stock across distribution centers with an immutable append-only ledger enforced by MongoDB transactions.
- **Explainable Statistical Forecasting Engine:** Deconstructs 180 days of daily sales into a 28-day baseline, dampened linear regression slope, and day-of-week seasonality index with an 80% confidence interval.
- **Smart Replenishment Queue:** Automatically flags SKUs into Critical, Warning, and Watch tiers based on whether existing stock covers demand during supplier lead time, with 1-click Purchase Order generation.
- **Restocking & Fulfillment Workflows:** Full purchasing pipeline (draft → ordered → partially received → received) and sales order fulfillment with strict HTTP 422 oversell prevention.

## Results & Backtest Verification
Rather than relying on black-box external AI APIs, StockSense includes an automated backtest harness holding out the last 30 days of sales history:
- **37.2% Median MAPE** across 40 diverse retail SKUs.
- **Zero External ML Dependencies:** Completely self-contained, lightning-fast execution (<5 seconds to recompute 40 SKUs), and zero recurring API costs.
- **Deterministic Operational Auditing:** 12,000+ ledger entries maintaining 100% snapshot consistency.

## Tech Stack
- **Full-Stack:** Next.js 14+ (App Router, Turbopack), TypeScript
- **Database:** MongoDB (Official Node.js Driver, Replica Set Transactions, `$jsonSchema` validation)
- **UI & Visualization:** Tailwind CSS, shadcn/ui, Recharts
- **State & Testing:** TanStack Query v5, Vitest

---

## What I Can Build For You
1. **Custom Inventory & Order Portals:** Tailored to your specific supply chain, warehouse network, or Shopify/WooCommerce store.
2. **Predictive Replenishment Models:** Explainable time-series demand forecasting that your operations team can actually understand and trust.
3. **High-Performance Document Databases:** Auditable document schemas, aggregation pipelines, and atomic transaction architectures in MongoDB.

---

### 60-Word Portfolio Blurb
*StockSense is a multi-warehouse inventory management system with an integrated 30-day statistical demand forecasting engine. Built with Next.js, TypeScript, and MongoDB transactions, it predicts stockouts before they happen and ranks reorder urgency by supplier lead times, achieving a 37.2% Median MAPE across 40 SKUs with zero external AI dependencies.*

### 10 Upwork Skill Tags
`MongoDB` · `Next.js` · `TypeScript` · `shadcn/ui` · `Demand Forecasting` · `Inventory Management` · `Time-Series Analysis` · `REST API Design` · `Data Aggregation` · `Dashboard Design`
