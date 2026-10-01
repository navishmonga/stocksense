import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

import { ObjectId } from "mongodb";
import { getDb, getClient } from "../src/lib/mongodb";
import { initDb } from "./init-db";
import { hashPassword } from "../src/lib/auth";
import { ForecastService } from "../src/services/forecast.service";
import fs from "fs";
import path from "path";
import { subDays, addDays } from "date-fns";

export async function runSeed(reset = false) {
  const db = await getDb();
  console.log(`[seed] Starting seed process on ${db.databaseName} (reset=${reset})...`);

  if (reset) {
    console.log("[seed] Reset requested. Dropping collections...");
    const colls = await db.listCollections().toArray();
    for (const coll of colls) {
      if (!coll.name.startsWith("system.")) {
        await db.collection(coll.name).drop();
        console.log(`  Dropped: ${coll.name}`);
      }
    }
  }

  // Ensure collections, schemas, and indexes
  await initDb();

  const now = new Date();

  // 1. Settings
  console.log("[seed] Upserting singleton settings...");
  await db.collection("settings").updateOne(
    { _id: "singleton" as any },
    {
      $set: {
        _id: "singleton",
        companyName: "Northwind Outfitters",
        currencySymbol: "$",
        defaultLeadTimeDays: 7,
        defaultSafetyStockDays: 5,
        lowStockThresholdPct: 20,
        updatedAt: now,
      },
    },
    { upsert: true }
  );

  // 2. Warehouses
  console.log("[seed] Seeding warehouses...");
  const warehousesData = [
    { code: "EAST", name: "East Coast DC, NJ", address: "400 Logistics Blvd, Secaucus, NJ 07094", createdAt: now },
    { code: "WEST", name: "West Coast DC, CA", address: "1200 Pacific Way, Ontario, CA 91761", createdAt: now },
  ];

  const warehouseMap = new Map<string, ObjectId>();
  for (const wh of warehousesData) {
    const res = await db.collection("warehouses").findOneAndUpdate(
      { code: wh.code as any },
      { $set: wh },
      { upsert: true, returnDocument: "after" }
    );
    if (res?._id) warehouseMap.set(wh.code, res._id);
  }

  const eastId = warehouseMap.get("EAST")!;
  const westId = warehouseMap.get("WEST")!;

  // 3. Users
  console.log("[seed] Seeding users (Nora Admin & Arjun Patel)...");
  const demoPasswordHash = await hashPassword("Demo@1234");
  const usersData = [
    {
      email: "admin@stocksense.demo",
      name: "Nora Admin",
      passwordHash: demoPasswordHash,
      role: "admin",
      createdAt: now,
    },
    {
      email: "arjun@stocksense.demo",
      name: "Arjun Patel",
      passwordHash: demoPasswordHash,
      role: "staff",
      createdAt: now,
    },
  ];

  for (const u of usersData) {
    await db.collection("users").updateOne(
      { email: u.email },
      { $set: u },
      { upsert: true }
    );
  }

  // 4. Products (40 SKUs)
  console.log("[seed] Seeding 40 Northwind Outfitters products...");
  const rawProducts = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, "../seed/products.json"), "utf-8")
  );

  const productMap = new Map<string, any>();
  for (const p of rawProducts) {
    const res = await db.collection("products").findOneAndUpdate(
      { sku: p.sku },
      {
        $set: {
          ...p,
          imageUrl: p.imageUrl || null,
          status: "active",
          updatedAt: now,
        },
        $setOnInsert: {
          createdAt: now,
        },
      },
      { upsert: true, returnDocument: "after" }
    );
    if (res) productMap.set(p.sku, res);
  }

  // 5. Generate 180 days of daily sales history per product and initial stock (§16.4 & §16.5)
  console.log("[seed] Generating 180-day sales history and calibrated stock levels...");
  const historyDays = 180;
  const startDate = subDays(now, historyDays);

  // Clear existing movements and inventory to guarantee target state
  await db.collection("stock_movements").deleteMany({});
  await db.collection("inventory").deleteMany({});

  const allMovements: any[] = [];
  const inventoryRecords: any[] = [];

  const productsList = Array.from(productMap.values());

  // Deterministically categorize products into:
  // 6 Critical, 8 Warning, 10 Watch, 16 Healthy
  const targetUrgency: ("critical" | "warning" | "watch" | "healthy")[] = [
    ...new Array(6).fill("critical"),
    ...new Array(8).fill("warning"),
    ...new Array(10).fill("watch"),
    ...new Array(16).fill("healthy"),
  ];

  for (let pIdx = 0; pIdx < productsList.length; pIdx++) {
    const product = productsList[pIdx];
    const category = product.category;
    const urgencyGoal = targetUrgency[pIdx] || "healthy";

    // Base daily demand: fast movers for first few, moderate for middle, slower for others
    let baseRate = 3.5;
    if (pIdx < 10) baseRate = 5.5;
    else if (pIdx < 25) baseRate = 3.0;
    else baseRate = 1.8;

    // Trend: ~30% upward trend, ~10% downward, rest flat
    let trendFactor = 0;
    if (pIdx % 3 === 0) trendFactor = 0.008; // mild upward
    else if (pIdx === 38 || pIdx === 39) trendFactor = -0.005; // slight decline

    let totalSoldEast = 0;
    let totalSoldWest = 0;

    // Daily sales generator
    for (let dayOffset = 0; dayOffset < historyDays; dayOffset++) {
      const currentDay = addDays(startDate, dayOffset);
      const dayOfWeek = currentDay.getDay(); // 0=Sun, 6=Sat

      // Weekend leisure bump (apparel & accessories)
      let weekendMult = 1.0;
      if (dayOfWeek === 0 || dayOfWeek === 6) {
        weekendMult = (category === "apparel" || category === "accessories") ? 1.45 : 1.15;
      }

      const trendMult = 1 + trendFactor * dayOffset;
      const expectedDaily = baseRate * weekendMult * trendMult;

      // Realistic pseudo-random variation (deterministic using product index + dayOffset)
      const seedVal = Math.sin(pIdx * 1000 + dayOffset) * 10000;
      const noise = (seedVal - Math.floor(seedVal)) * 0.8 + 0.6; // 0.6 to 1.4
      const dailyQty = Math.max(0, Math.round(expectedDaily * noise));

      if (dailyQty > 0) {
        // Split sales roughly 60/40 between East and West DC
        const eastQty = Math.ceil(dailyQty * 0.6);
        const westQty = dailyQty - eastQty;

        if (eastQty > 0) {
          totalSoldEast += eastQty;
          allMovements.push({
            productId: product._id,
            warehouseId: eastId,
            type: "sale",
            direction: "out",
            quantity: eastQty,
            referenceType: "sales_order",
            referenceId: null,
            reason: "Online store order fulfillment",
            occurredAt: currentDay,
            createdAt: currentDay,
            createdBy: "system",
          });
        }

        if (westQty > 0) {
          totalSoldWest += westQty;
          allMovements.push({
            productId: product._id,
            warehouseId: westId,
            type: "sale",
            direction: "out",
            quantity: westQty,
            referenceType: "sales_order",
            referenceId: null,
            reason: "Online store order fulfillment",
            occurredAt: currentDay,
            createdAt: currentDay,
            createdBy: "system",
          });
        }
      }
    }

    // Now calibrate initial stock so final current stock matches target urgency!
    // Estimated lead-time demand: baseRate * leadTimeDays
    const leadTime = product.supplierLeadTimeDays || 7;
    const safetyDays = 5;
    const leadTimeDemand = Math.round(baseRate * leadTime);
    const reorderThreshold = Math.round(baseRate * (leadTime + safetyDays));

    let finalStockTarget = 0;
    if (urgencyGoal === "critical") {
      finalStockTarget = Math.max(2, Math.floor(leadTimeDemand * 0.4)); // below lead time demand
    } else if (urgencyGoal === "warning") {
      finalStockTarget = Math.max(leadTimeDemand + 2, Math.floor(reorderThreshold * 0.85)); // between lead & threshold
    } else if (urgencyGoal === "watch") {
      finalStockTarget = Math.min(product.reorderPoint || 15, reorderThreshold + 5);
    } else {
      finalStockTarget = Math.max(reorderThreshold + 30, (product.reorderQuantityDefault || 50) + 20);
    }

    const finalEastStock = Math.ceil(finalStockTarget * 0.6);
    const finalWestStock = finalStockTarget - finalEastStock;

    const initialEast = totalSoldEast + finalEastStock;
    const initialWest = totalSoldWest + finalWestStock;

    // Initial stock movements 180 days ago
    allMovements.push(
      {
        productId: product._id,
        warehouseId: eastId,
        type: "initial_stock",
        direction: "in",
        quantity: initialEast,
        referenceType: "manual",
        referenceId: null,
        reason: "Initial baseline warehouse stock",
        occurredAt: startDate,
        createdAt: startDate,
        createdBy: "system",
      },
      {
        productId: product._id,
        warehouseId: westId,
        type: "initial_stock",
        direction: "in",
        quantity: initialWest,
        referenceType: "manual",
        referenceId: null,
        reason: "Initial baseline warehouse stock",
        occurredAt: startDate,
        createdAt: startDate,
        createdBy: "system",
      }
    );

    // Current inventory documents
    inventoryRecords.push(
      {
        productId: product._id,
        warehouseId: eastId,
        quantityOnHand: finalEastStock,
        quantityReserved: 0,
        updatedAt: now,
      },
      {
        productId: product._id,
        warehouseId: westId,
        quantityOnHand: finalWestStock,
        quantityReserved: 0,
        updatedAt: now,
      }
    );
  }

  // Insert in chunks to optimize
  console.log(`[seed] Inserting ${allMovements.length} stock ledger records...`);
  const chunkSize = 2000;
  for (let i = 0; i < allMovements.length; i += chunkSize) {
    await db.collection("stock_movements").insertMany(allMovements.slice(i, i + chunkSize));
  }

  console.log(`[seed] Inserting ${inventoryRecords.length} inventory snapshots...`);
  await db.collection("inventory").insertMany(inventoryRecords);

  // 6. Seed Purchase Orders (15+) across all status stages
  console.log("[seed] Seeding 16 purchase orders across pipeline stages...");
  await db.collection("purchase_orders").deleteMany({});

  const poStatuses: ("draft" | "ordered" | "partially_received" | "received" | "cancelled")[] = [
    "ordered", "ordered", "partially_received", "draft", "ordered",
    "received", "received", "received", "received", "partially_received",
    "ordered", "draft", "received", "received", "cancelled", "ordered"
  ];

  for (let i = 0; i < poStatuses.length; i++) {
    const status = poStatuses[i];
    const poNum = 1001 + i;
    const p1 = productsList[i % productsList.length];
    const p2 = productsList[(i + 5) % productsList.length];
    const whId = i % 2 === 0 ? eastId : westId;

    const qty1 = p1.reorderQuantityDefault || 40;
    const qty2 = p2.reorderQuantityDefault || 30;

    let rec1 = 0;
    let rec2 = 0;
    if (status === "received") {
      rec1 = qty1;
      rec2 = qty2;
    } else if (status === "partially_received") {
      rec1 = Math.floor(qty1 * 0.5);
      rec2 = 0;
    }

    await db.collection("purchase_orders").insertOne({
      reference: `PO-${poNum}`,
      supplierName: p1.supplierName || "Highland Gear Supply",
      warehouseId: whId,
      status,
      lineItems: [
        { productId: p1._id, quantityOrdered: qty1, quantityReceived: rec1, unitCost: p1.costPrice },
        { productId: p2._id, quantityOrdered: qty2, quantityReceived: rec2, unitCost: p2.costPrice },
      ],
      expectedDate: addDays(now, (i % 7) + 3),
      notes: `Restock shipment for ${whId.equals(eastId) ? "East Coast DC" : "West Coast DC"}`,
      createdBy: "Nora Admin",
      createdAt: subDays(now, 10 - (i % 8)),
      updatedAt: now,
    });
  }

  // 7. Seed Sales Orders (30+)
  console.log("[seed] Seeding 32 sales orders across pipeline stages...");
  await db.collection("sales_orders").deleteMany({});

  const customerNames = [
    "Sarah Jenkins", "Liam Vance", "Emma Thompson", "David Miller",
    "Sophia Chen", "Marcus Brody", "Olivia Wilson", "Lucas Taylor",
    "Ava Martinez", "Ethan Davies", "Isabella Clark", "Noah Anderson"
  ];

  const soStatuses: ("pending" | "fulfilled" | "shipped" | "cancelled")[] = [
    "pending", "pending", "pending", "fulfilled", "fulfilled",
    "shipped", "shipped", "shipped", "shipped", "shipped",
    "shipped", "shipped", "cancelled", "pending", "shipped"
  ];

  for (let i = 0; i < 32; i++) {
    const status = soStatuses[i % soStatuses.length];
    const soNum = 1001 + i;
    const p1 = productsList[(i * 2) % productsList.length];
    const p2 = productsList[(i * 2 + 1) % productsList.length];
    const whId = i % 2 === 0 ? eastId : westId;

    const qty1 = (i % 3) + 1;
    const qty2 = (i % 2) + 1;

    // If pending, reserve stock
    if (status === "pending") {
      await db.collection("inventory").updateOne(
        { productId: p1._id, warehouseId: whId },
        { $inc: { quantityReserved: qty1 } }
      );
      await db.collection("inventory").updateOne(
        { productId: p2._id, warehouseId: whId },
        { $inc: { quantityReserved: qty2 } }
      );
    }

    await db.collection("sales_orders").insertOne({
      reference: `SO-${soNum}`,
      customerName: customerNames[i % customerNames.length],
      warehouseId: whId,
      status,
      lineItems: [
        { productId: p1._id, quantity: qty1, unitPrice: p1.sellPrice },
        { productId: p2._id, quantity: qty2, unitPrice: p2.sellPrice },
      ],
      orderedAt: subDays(now, (i % 20)),
      createdBy: "system",
      createdAt: subDays(now, (i % 20)),
      updatedAt: now,
    });
  }

  // Update counters
  await db.collection("counters").updateOne(
    { _id: "purchase_order" as any },
    { $set: { seq: poStatuses.length } },
    { upsert: true }
  );
  await db.collection("counters").updateOne(
    { _id: "sales_order" as any },
    { $set: { seq: 32 } },
    { upsert: true }
  );

  // 8. Recompute forecasts for all products
  console.log("[seed] Computing 30-day demand forecasts for all 40 products...");
  const fcRes = await ForecastService.recompute();
  console.log(`[seed] Forecasts computed: ${fcRes.updated} products in ${fcRes.tookMs}ms`);

  console.log("[seed] Seeding successfully completed! StockSense is ready for demo.");
}

if (process.argv[1]?.endsWith("seed.ts")) {
  const shouldReset = process.argv.includes("--reset");
  runSeed(shouldReset)
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[seed] Seed failed:", err);
      process.exit(1);
    });
}
