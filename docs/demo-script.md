# StockSense — 3-Minute Demo Walkthrough Script

> **Target Audience:** Portfolio reviewers, potential clients, engineering leads.  
> **Demo Duration:** 3 minutes (~180 seconds).  
> **Demo URL:** `http://localhost:3000`  
> **Demo Credentials:** `admin@stocksense.demo` / `Demo@1234` (or click "Nora (Admin)").

---

## Timeline & Narration

### [00:00 – 00:30] Introduction & One-Click Demo Access
- **Action:** Open `http://localhost:3000/login`.
- **Narration:**  
  *"Welcome to StockSense. Small retailers lose thousands of dollars each month either by stocking out of bestsellers or over-purchasing inventory that ties up cash. StockSense solves this by giving store operators forward visibility into demand.*  
  *We'll log in using our one-click demo profile as Nora Admin."*
- **Action:** Click **"Nora (Admin)"** button. Instantly lands on `/dashboard`.

---

### [00:30 – 01:05] The Executive Dashboard & Visual Intelligence
- **Action:** Point out the Hero Metric card and Area Chart.
- **Narration:**  
  *"Our dashboard uses a high-contrast duo-tone aesthetic designed for fast operational scanning. Immediately, Nora sees Northwind Outfitters has sold over $18,000 this month with a live sales velocity curve.*  
  *On the right, action cards highlight high-priority restocks and dispatched shipments. Further down, our predicted stockout timeline flags exactly which items run out over the next 30 days based on historical sales."*

---

### [01:05 – 01:40] Demand-Driven Reorder Showcase & 1-Click PO Generation
- **Action:** Click **"Reorder"** in the sidebar (highlighting the notification badge).
- **Narration:**  
  *"Here is the core differentiator: the Demand-Driven Reorder Queue. Unlike simple spreadsheets that alert you only after stock drops below a fixed number, StockSense factors in supplier lead times and daily demand velocity.*  
  *In the Critical section, these items will stock out before a new shipment could even arrive if ordered today. For the Trailblazer Fleece Jacket, we see 5 days of stock left with a 10-day lead time.*  
  *With one click on 'Create PO', StockSense pre-fills a purchase order with the supplier, recommended order quantity rounded to the nearest 5, and the lowest-stock warehouse."*
- **Action:** Click **"Create PO"** on a critical item, review the modal, and click **"Confirm & Send to Supplier"**. Toast notifies order created.

---

### [01:40 – 02:10] Purchase Order Receiving & Multi-Warehouse Ledger
- **Action:** Navigate to `/purchase-orders`.
- **Narration:**  
  *"In Purchase Orders, we track the full restocking lifecycle from draft to ordered, partially received, and received.*  
  *Let's receive items for PO-1001. As we enter the received quantity, StockSense executes a MongoDB multi-document transaction: updating the inventory snapshot and recording an immutable entry in the stock ledger.*  
  *No inventory quantity can ever change in StockSense without an auditable ledger record."*
- **Action:** Open **"Receive Restock"**, enter quantities, click **"Confirm & Update Stock"**.

---

### [02:10 – 02:35] Sales Orders & Strict Oversell Protection (HTTP 422)
- **Action:** Navigate to `/sales-orders`.
- **Narration:**  
  *"Now let's look at outbound orders. When an order is placed, stock is reserved to prevent double-selling. If someone attempts to simulate an order exceeding available warehouse stock, StockSense rejects the transaction with a clear HTTP 422 error listing short items."*
- **Action:** Click **"Fulfill"** on an order, showing seamless transition to fulfilled and shipped.

---

### [02:35 – 03:00] Product Forecast Deep-Dive & Real Backtest Accuracy
- **Action:** Navigate to `/products` and click on any SKU (e.g. `APP-FLC-001`).
- **Narration:**  
  *"On the product detail view, the Forecast tab shows the 30-day projected sales curve with an 80% confidence band and a plain-language summary sentence.*  
  *Best of all, our forecast engine isn't a hand-waved AI wrapper. We run an automated backtest harness holding out the last 30 days of data, verifying a 37.2% Median MAPE across all 40 SKUs.*  
  *StockSense is fully self-contained, offline-capable, and production ready."*
