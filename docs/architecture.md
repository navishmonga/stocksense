# StockSense Architecture Specification

## 1. System Overview

StockSense is an operational inventory and demand forecasting platform engineered for small-to-medium retail and e-commerce businesses. It combines real-time multi-warehouse stock management with a transparent statistical demand forecasting engine that projects 30-day SKU velocity.

```mermaid
flowchart TD
    subgraph Client ["Browser (React 19 / Next.js)"]
        UI["Tailwind CSS + shadcn Components"]
        TQ["TanStack React Query v5"]
        Charts["Recharts Themed Visualizations"]
    end

    subgraph Server ["Next.js 14+ App Router Monolith"]
        API["Route Handlers (/api/*)"]
        Auth["JWT Cookie Auth + RBAC (Admin / Staff)"]
        
        subgraph Services ["Domain Service Layer"]
            PS["ProductService"]
            IS["InventoryService (Ledger Invariant)"]
            POS["PurchaseOrderService"]
            SOS["SalesOrderService"]
            AS["AnalyticsService (Mongo Aggregations)"]
            SS["SettingsService"]
        end

        subgraph ForecastEngine ["Demand Forecasting Engine"]
            MA["28-Day Baseline Level"]
            TR["Dampened Linear Trend (0.5x Slope)"]
            WS["Day-of-Week Seasonality Index (Mon..Sun)"]
            CB["80% Confidence Interval (+/- 1.28 stdDev)"]
            WF["90-Day Walk-Forward Stockout Date"]
        end
    end

    subgraph Database ["MongoDB Atlas (Replica Set)"]
        C_Users[("users")]
        C_Warehouses[("warehouses")]
        C_Products[("products")]
        C_Inventory[("inventory (Snapshots)")]
        C_Movements[("stock_movements (Immutable Ledger)")]
        C_POs[("purchase_orders")]
        C_SOs[("sales_orders")]
        C_Forecasts[("forecasts (Pre-computed Cache)")]
        C_Counters[("counters (Atomic Sequences)")]
        C_Settings[("settings (Singleton)")]
    end

    UI --> TQ
    TQ -->|HTTP Fetch with JWT Cookie| API
    API --> Auth
    Auth --> Services
    Services --> ForecastEngine
    IS -->|Multi-Document Transaction| C_Inventory
    IS -->|Multi-Document Transaction| C_Movements
    Services --> Database
    ForecastEngine --> C_Forecasts
```

---

## 2. Key Architectural Invariants

### 2.1 The Stock Ledger Invariant (§13.1)
- **Rule:** Under no circumstance may any code path modify `inventory.quantityOnHand` without inserting an immutable `stock_movements` record within the same operation.
- **Enforcement:** Encapsulated solely inside `InventoryService.applyMovement()`.
- **Database Consistency:** Uses MongoDB multi-document transactions (`session.withTransaction()`) ensuring atomicity.
- **Verification:** An automated unit test scans the codebase (`tests/unit/stock-ledger-invariant.test.ts`) ensuring no raw queries write to `inventory` outside `inventory.service.ts`.

### 2.2 Transparent Statistical Forecasting (§10)
- **Why No External LLM/Neural Net for Core Projections:**
  Small-to-medium retail catalogs with 180 days of sparse daily sales perform poorly with deep black-box models. StockSense uses an explainable, deterministic statistical method:
  1. **Level:** 28-day moving average.
  2. **Trend:** Linear regression slope over 180 days dampened by `0.5x` to prevent noisy runaway projections.
  3. **Seasonality:** Day-of-week index clipped to `[0.4, 2.5]`.
  4. **Stockout Walk-Forward:** Daily simulation walk-forward up to 90 days.
  5. **Accuracy Verification:** Backtested against a 30-day holdout set yielding verifiable MAPE and MAE metrics.

### 2.3 Strict Oversell Protection (§13.3)
- Sales orders reserve stock at creation (`quantityReserved += qty`).
- Fulfillment re-verifies actual on-hand stock and aborts with HTTP 422 if stock was reduced by manual write-downs, listing short items explicitly.

---

## 3. Technology Stack & Decision Rationale

| Layer | Selection | Rationale |
|---|---|---|
| **Framework** | Next.js 14+ (App Router, Turbopack) | Monolithic deployable with unified TypeScript API route handlers. |
| **Database** | MongoDB Node.js Driver (Official) | Direct driver usage enables collection-level JSON Schema (`$jsonSchema`) validation and native aggregation pipelines without ORM overhead. |
| **Design System** | Tailwind CSS + shadcn/ui | High data density duo-tone obsidian & warm alabaster design inspired by modern SaaS operational consoles. |
| **State & Cache** | TanStack Query v5 | Client-side caching, optimistic mutations, and refetch deduplication. |
| **Security** | `jose` JWT + `bcryptjs` in httpOnly cookies | CSRF-safe `sameSite: "lax"`, tamper-resistant session storage with 8h TTL. |
