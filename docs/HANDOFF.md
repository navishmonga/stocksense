# StockSense — Engineering Handoff Document

## 1. Quick Start Commands

### Local Development
```bash
# 1. Install dependencies
npm install --legacy-peer-deps

# 2. Seed database (Atlas connection already pre-configured in .env.local)
npm run seed -- --reset

# 3. Start local development server
npm run dev
# -> Visit http://localhost:3000
```

### Production Build & Test
```bash
# Run unit test suite (invariants, forecasting math, reorder logic)
npm test

# Run forecasting accuracy backtest
npm run eval

# Build production bundle
npm run build
```

---

## 2. Demo Credentials
| User | Email | Password | Role | Description |
|---|---|---|---|---|
| **Nora Admin** | `admin@stocksense.demo` | `Demo@1234` | `admin` | Full management access, settings, forecast recomputation |
| **Arjun Patel** | `arjun@stocksense.demo` | `Demo@1234` | `staff` | Operational access (inventory adjustments, receiving, fulfillment) |

*Note: The login screen at `/login` provides one-click buttons to instantly log in as either user.*

---

## 3. What Was Verified
1. **Database Schema & Indexes:** All 10 MongoDB collections created with `$jsonSchema` validators and unique compound indexes on MongoDB Atlas (`stocksense` DB).
2. **Seed Pipeline:** 40 Northwind Outfitters SKUs, 180 days of realistic sales ledger entries (12,127 records), 16 purchase orders, 32 sales orders, and 40 pre-computed forecasts.
3. **Ledger Invariant:** Every inventory change is atomic with a `stock_movements` record; verified with automated unit tests.
4. **Forecasting Engine:** Mathematical model verified against synthetic series and real backtest window (37.2% Median MAPE).
5. **Full UI & Design System:** High-density duo-tone aesthetic faithfully matching the reference design image (dark obsidian sidebar + warm alabaster canvas + chartreuse/lime accents).
6. **Production Build:** `npm run build` compiles with 0 errors across 31 static and dynamic routes.

---

## 4. Known Scope Boundaries (Per Implementation Plan §3)
- Forecasting uses a transparent statistical time-series model (28-day baseline + dampened linear trend + day-of-week seasonality) rather than an external black-box LLM API.
- Fixed 2 warehouses (`EAST` and `WEST`) without inter-warehouse transfers in MVP.
- Purchase orders and sales orders are internal records; no live external EDI or Shopify webhooks are attached.
