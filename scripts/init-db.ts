import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

import { getDb, getClient } from "../src/lib/mongodb";

export async function initDb() {
  const db = await getDb();
  console.log(`[init-db] Initializing database: ${db.databaseName}`);

  const existingCollections = await db.listCollections().toArray();
  const existingNames = new Set(existingCollections.map((c) => c.name));

  // 1. users collection
  if (!existingNames.has("users")) {
    await db.createCollection("users", {
      validationLevel: "moderate",
      validator: {
        $jsonSchema: {
          bsonType: "object",
          required: ["email", "name", "passwordHash", "role", "createdAt"],
          properties: {
            email: { bsonType: "string" },
            name: { bsonType: "string" },
            passwordHash: { bsonType: "string" },
            role: { enum: ["admin", "staff"] },
            createdAt: { bsonType: "date" },
          },
        },
      },
    });
    console.log("  Created collection: users");
  }
  await db.collection("users").createIndex({ email: 1 }, { unique: true });

  // 2. warehouses collection
  if (!existingNames.has("warehouses")) {
    await db.createCollection("warehouses", {
      validationLevel: "moderate",
      validator: {
        $jsonSchema: {
          bsonType: "object",
          required: ["code", "name", "address", "createdAt"],
          properties: {
            code: { enum: ["EAST", "WEST"] },
            name: { bsonType: "string" },
            address: { bsonType: "string" },
            createdAt: { bsonType: "date" },
          },
        },
      },
    });
    console.log("  Created collection: warehouses");
  }
  await db.collection("warehouses").createIndex({ code: 1 }, { unique: true });

  // 3. products collection
  if (!existingNames.has("products")) {
    await db.createCollection("products", {
      validationLevel: "moderate",
      validator: {
        $jsonSchema: {
          bsonType: "object",
          required: ["sku", "name", "category", "costPrice", "sellPrice", "status", "createdAt", "updatedAt"],
          properties: {
            sku: { bsonType: "string" },
            name: { bsonType: "string" },
            category: { enum: ["apparel", "footwear", "camping_gear", "accessories"] },
            description: { bsonType: ["string", "null"] },
            costPrice: { bsonType: ["double", "int", "long"], minimum: 0 },
            sellPrice: { bsonType: ["double", "int", "long"], minimum: 0 },
            supplierName: { bsonType: ["string", "null"] },
            supplierLeadTimeDays: { bsonType: ["int", "long", "double", "null"], minimum: 0 },
            reorderPoint: { bsonType: ["int", "long", "double", "null"], minimum: 0 },
            reorderQuantityDefault: { bsonType: ["int", "long", "double", "null"], minimum: 1 },
            imageUrl: { bsonType: ["string", "null"] },
            status: { enum: ["active", "archived"] },
            createdAt: { bsonType: "date" },
            updatedAt: { bsonType: "date" },
          },
        },
      },
    });
    console.log("  Created collection: products");
  }
  await db.collection("products").createIndex({ sku: 1 }, { unique: true });
  await db.collection("products").createIndex({ category: 1 });
  await db.collection("products").createIndex({ status: 1 });
  await db.collection("products").createIndex({ name: "text", sku: "text" });

  // 4. inventory collection
  if (!existingNames.has("inventory")) {
    await db.createCollection("inventory", {
      validationLevel: "moderate",
      validator: {
        $jsonSchema: {
          bsonType: "object",
          required: ["productId", "warehouseId", "quantityOnHand", "quantityReserved", "updatedAt"],
          properties: {
            productId: { bsonType: "objectId" },
            warehouseId: { bsonType: "objectId" },
            quantityOnHand: { bsonType: ["int", "long", "double"], minimum: 0 },
            quantityReserved: { bsonType: ["int", "long", "double"], minimum: 0 },
            updatedAt: { bsonType: "date" },
          },
        },
      },
    });
    console.log("  Created collection: inventory");
  }
  await db.collection("inventory").createIndex({ productId: 1, warehouseId: 1 }, { unique: true });

  // 5. stock_movements collection
  if (!existingNames.has("stock_movements")) {
    await db.createCollection("stock_movements", {
      validationLevel: "moderate",
      validator: {
        $jsonSchema: {
          bsonType: "object",
          required: ["productId", "warehouseId", "type", "direction", "quantity", "occurredAt", "createdAt", "createdBy"],
          properties: {
            productId: { bsonType: "objectId" },
            warehouseId: { bsonType: "objectId" },
            type: { enum: ["purchase_receipt", "sale", "manual_adjustment", "initial_stock"] },
            direction: { enum: ["in", "out"] },
            quantity: { bsonType: ["int", "long", "double"], minimum: 1 },
            referenceType: { enum: ["purchase_order", "sales_order", "manual", null] },
            referenceId: { bsonType: ["objectId", "null"] },
            reason: { bsonType: ["string", "null"] },
            occurredAt: { bsonType: "date" },
            createdAt: { bsonType: "date" },
            createdBy: { bsonType: "string" },
          },
        },
      },
    });
    console.log("  Created collection: stock_movements");
  }
  await db.collection("stock_movements").createIndex({ productId: 1, occurredAt: -1 });
  await db.collection("stock_movements").createIndex({ referenceType: 1, referenceId: 1 });
  await db.collection("stock_movements").createIndex({ warehouseId: 1, occurredAt: -1 });

  // 6. purchase_orders collection
  if (!existingNames.has("purchase_orders")) {
    await db.createCollection("purchase_orders", {
      validationLevel: "moderate",
      validator: {
        $jsonSchema: {
          bsonType: "object",
          required: ["reference", "supplierName", "warehouseId", "status", "lineItems", "createdAt", "updatedAt"],
          properties: {
            reference: { bsonType: "string" },
            supplierName: { bsonType: "string" },
            warehouseId: { bsonType: "objectId" },
            status: { enum: ["draft", "ordered", "partially_received", "received", "cancelled"] },
            lineItems: {
              bsonType: "array",
              items: {
                bsonType: "object",
                required: ["productId", "quantityOrdered", "quantityReceived", "unitCost"],
                properties: {
                  productId: { bsonType: "objectId" },
                  quantityOrdered: { bsonType: ["int", "long", "double"], minimum: 1 },
                  quantityReceived: { bsonType: ["int", "long", "double"], minimum: 0 },
                  unitCost: { bsonType: ["double", "int", "long"], minimum: 0 },
                },
              },
            },
            expectedDate: { bsonType: ["date", "null"] },
            notes: { bsonType: ["string", "null"] },
            createdBy: { bsonType: "string" },
            createdAt: { bsonType: "date" },
            updatedAt: { bsonType: "date" },
          },
        },
      },
    });
    console.log("  Created collection: purchase_orders");
  }
  await db.collection("purchase_orders").createIndex({ reference: 1 }, { unique: true });
  await db.collection("purchase_orders").createIndex({ status: 1 });
  await db.collection("purchase_orders").createIndex({ warehouseId: 1 });

  // 7. sales_orders collection
  if (!existingNames.has("sales_orders")) {
    await db.createCollection("sales_orders", {
      validationLevel: "moderate",
      validator: {
        $jsonSchema: {
          bsonType: "object",
          required: ["reference", "customerName", "warehouseId", "status", "lineItems", "orderedAt", "createdAt", "updatedAt"],
          properties: {
            reference: { bsonType: "string" },
            customerName: { bsonType: "string" },
            warehouseId: { bsonType: "objectId" },
            status: { enum: ["pending", "fulfilled", "shipped", "cancelled"] },
            lineItems: {
              bsonType: "array",
              items: {
                bsonType: "object",
                required: ["productId", "quantity", "unitPrice"],
                properties: {
                  productId: { bsonType: "objectId" },
                  quantity: { bsonType: ["int", "long", "double"], minimum: 1 },
                  unitPrice: { bsonType: ["double", "int", "long"], minimum: 0 },
                },
              },
            },
            orderedAt: { bsonType: "date" },
            createdBy: { bsonType: "string" },
            createdAt: { bsonType: "date" },
            updatedAt: { bsonType: "date" },
          },
        },
      },
    });
    console.log("  Created collection: sales_orders");
  }
  await db.collection("sales_orders").createIndex({ reference: 1 }, { unique: true });
  await db.collection("sales_orders").createIndex({ status: 1 });
  await db.collection("sales_orders").createIndex({ warehouseId: 1 });
  await db.collection("sales_orders").createIndex({ orderedAt: -1 });

  // 8. forecasts collection
  if (!existingNames.has("forecasts")) {
    await db.createCollection("forecasts", {
      validationLevel: "moderate",
      validator: {
        $jsonSchema: {
          bsonType: "object",
          required: ["productId", "dailyAvgDemand", "weeklySeasonalityIndex", "trendSlopePerDay", "predictedDemand30d", "predictedDailyDemand", "currentStockTotal", "modelConfidence", "dataPointsUsed", "computedAt"],
          properties: {
            productId: { bsonType: "objectId" },
            dailyAvgDemand: { bsonType: ["double", "int", "long"] },
            weeklySeasonalityIndex: { bsonType: "array" },
            trendSlopePerDay: { bsonType: ["double", "int", "long"] },
            predictedDemand30d: { bsonType: ["double", "int", "long"] },
            predictedDailyDemand: { bsonType: "array" },
            currentStockTotal: { bsonType: ["int", "long", "double"] },
            predictedStockoutDate: { bsonType: ["date", "null"] },
            modelConfidence: { enum: ["high", "medium", "low"] },
            dataPointsUsed: { bsonType: ["int", "long"] },
            computedAt: { bsonType: "date" },
          },
        },
      },
    });
    console.log("  Created collection: forecasts");
  }
  await db.collection("forecasts").createIndex({ productId: 1 }, { unique: true });
  await db.collection("forecasts").createIndex({ predictedStockoutDate: 1 });
  await db.collection("forecasts").createIndex({ computedAt: 1 });

  // 9. settings collection
  if (!existingNames.has("settings")) {
    await db.createCollection("settings");
    console.log("  Created collection: settings");
  }

  // 10. counters collection
  if (!existingNames.has("counters")) {
    await db.createCollection("counters");
    console.log("  Created collection: counters");
  }

  console.log("[init-db] All collections, validation schemas, and indexes applied successfully.");
}

if (process.argv[1]?.endsWith("init-db.ts")) {
  initDb()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[init-db] Error initializing database:", err);
      process.exit(1);
    });
}
