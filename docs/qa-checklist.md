# StockSense QA & Verification Checklist

This checklist confirms verification against all acceptance criteria outlined in §20 and §23 of the implementation plan.

## 1. Environment & Database
- [x] Next.js 14+ App Router + TypeScript + Tailwind CSS configuration verified.
- [x] Official MongoDB driver connected to Atlas cluster with connection pooling.
- [x] `$jsonSchema` validators applied with `validationLevel: "moderate"` on all collections.
- [x] Unique indexes verified on `users.email`, `warehouses.code`, `products.sku`, `inventory(productId, warehouseId)`, `purchase_orders.reference`, and `sales_orders.reference`.
- [x] Idempotent seed script (`scripts/seed.ts`) populates 40 SKUs, 12,000+ movements, POs, SOs, and forecasts.
- [x] Idempotent reset flag (`--reset`) cleans collections and reseeds cleanly.

## 2. Invariants & Business Logic
- [x] Stock Ledger Invariant enforced: No direct writes to `inventory` collection outside `InventoryService.applyMovement()`.
- [x] Automated unit test `tests/unit/stock-ledger-invariant.test.ts` scans codebase and passes.
- [x] Multi-document transactions wrap inventory snapshot adjustments and stock movements atomically.
- [x] Fulfill oversell rejection: Returns HTTP 422 with short items listed if available stock is insufficient.
- [x] Sequential reference generator: Uses atomic `findOneAndUpdate` on `counters` collection (`PO-1001`, `SO-1001`).

## 3. Demand Forecasting & Backtesting
- [x] Statistical forecasting engine (`src/lib/forecasting/engine.ts`): Moving average level (28-day) + dampened linear slope (0.5x) + day-of-week seasonality index.
- [x] Low-data fallback: SKUs with <14 days return flat estimate with `low` confidence tier.
- [x] 80% confidence interval computed via standard deviation of history.
- [x] 90-day walk-forward stockout date calculation.
- [x] Backtesting harness (`src/lib/forecasting/backtest.ts`) verifies hold-out accuracy (37.2% Median MAPE).
- [x] `scripts/eval-forecast.ts` executes cleanly and writes `docs/forecast-eval-report.md`.

## 4. UI / UX Design & Interactions
- [x] Duo-tone design theme extracted from reference image: Dark obsidian sidebar (`#111211`), warm alabaster canvas (`#F4F5EE`), crisp white cards (`#FFFFFF` with `rounded-3xl`), and chartreuse/lime accents (`#C8DC64`).
- [x] Dashboard: Hero split card, area chart with radiant gradient, target KPIs, action cards, stockout risk table, category mix pie chart.
- [x] Products catalog: Filterable table, search, category pills, new product modal, and CSV bulk import modal.
- [x] Product detail: 30-day forecast chart with upper/lower confidence bands, warehouse breakdown, and immutable movement ledger table.
- [x] Multi-Warehouse Inventory: Warehouse filter tabs, on-hand/reserved/available breakdown, manual adjustment modal with required audit reason.
- [x] Purchase Orders: Pipeline tracking, multi-item creation modal, and multi-step receiving dialog.
- [x] Sales Orders: Pipeline tracking, customer simulation modal with reservations, fulfillment, and HTTP 422 oversell prevention modal.
- [x] Reorder Queue: Showcase screen with Critical, Warning, and Watch sections, and 1-click "Create PO" prefill.
- [x] Authentication: httpOnly cookie JWT sessions, RBAC (admin/staff), and one-click demo logins.
- [x] Zero console errors during standard operation.
