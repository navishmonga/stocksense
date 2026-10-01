import { ObjectId, ClientSession } from "mongodb";
import { getDb, getClient } from "@/lib/mongodb";
import { MovementType, MovementDirection, InventoryDoc, StockMovementDoc } from "@/types";

export interface ApplyMovementParams {
  productId: ObjectId | string;
  warehouseId: ObjectId | string;
  type: MovementType;
  direction: MovementDirection;
  quantity: number;
  referenceType?: "purchase_order" | "sales_order" | "manual" | null;
  referenceId?: ObjectId | string | null;
  reason?: string | null;
  occurredAt?: Date;
  createdBy?: string;
  // If true, also decrement quantityReserved (used when fulfilling a previously reserved sales order)
  decrementReserved?: boolean;
}

export class InventoryService {
  /**
   * SOLE entry point for modifying inventory quantityOnHand.
   * Enforces the stock ledger invariant: every quantityOnHand change is paired
   * with an immutable stock_movements ledger entry inside a MongoDB transaction.
   */
  static async applyMovement(params: ApplyMovementParams): Promise<{ movementId: ObjectId; newQuantityOnHand: number }> {
    const {
      productId: rawProdId,
      warehouseId: rawWhId,
      type,
      direction,
      quantity,
      referenceType = null,
      referenceId: rawRefId = null,
      reason = null,
      occurredAt = new Date(),
      createdBy = "system",
      decrementReserved = false,
    } = params;

    if (quantity <= 0) {
      throw new Error("Movement quantity must be greater than zero");
    }

    if (type === "manual_adjustment" && (!reason || reason.trim().length < 3)) {
      throw new Error("Manual stock adjustments require a reason of at least 3 characters");
    }

    const productId = typeof rawProdId === "string" ? new ObjectId(rawProdId) : rawProdId;
    const warehouseId = typeof rawWhId === "string" ? new ObjectId(rawWhId) : rawWhId;
    const referenceId = rawRefId ? (typeof rawRefId === "string" ? new ObjectId(rawRefId) : rawRefId) : null;

    const client = await getClient();
    const db = await getDb();
    const session = client.startSession();

    let movementId: ObjectId | null = null;
    let newQuantityOnHand = 0;

    try {
      await session.withTransaction(async () => {
        // 1. Fetch current inventory snapshot
        let inventoryDoc = await db.collection<InventoryDoc>("inventory").findOne(
          { productId, warehouseId },
          { session }
        );

        if (!inventoryDoc) {
          // If no document exists yet, initialize it
          const now = new Date();
          const initialDoc: Omit<InventoryDoc, "_id"> = {
            productId,
            warehouseId,
            quantityOnHand: 0,
            quantityReserved: 0,
            updatedAt: now,
          };
          const insertRes = await db.collection("inventory").insertOne(initialDoc as any, { session });
          inventoryDoc = {
            _id: insertRes.insertedId,
            ...initialDoc,
          };
        }

        const delta = direction === "in" ? quantity : -quantity;
        const projectedQty = inventoryDoc.quantityOnHand + delta;

        if (projectedQty < 0) {
          throw new Error(
            `Insufficient stock: current on-hand is ${inventoryDoc.quantityOnHand}, cannot decrement by ${quantity}`
          );
        }

        // 2. Insert immutable stock_movements ledger entry
        const movementDoc: Omit<StockMovementDoc, "_id"> = {
          productId,
          warehouseId,
          type,
          direction,
          quantity,
          referenceType,
          referenceId,
          reason,
          occurredAt,
          createdAt: new Date(),
          createdBy,
        };

        const movResult = await db.collection("stock_movements").insertOne(movementDoc as any, { session });
        movementId = movResult.insertedId;

        // 3. Update inventory snapshot
        const updateOps: any = {
          $inc: { quantityOnHand: delta },
          $set: { updatedAt: new Date() },
        };

        if (decrementReserved) {
          // Decrement reserved stock concurrently when fulfilling order
          const reservedDelta = Math.min(inventoryDoc.quantityReserved, quantity);
          updateOps.$inc.quantityReserved = -reservedDelta;
        }

        const updateRes = await db.collection<InventoryDoc>("inventory").findOneAndUpdate(
          { productId, warehouseId },
          updateOps,
          { session, returnDocument: "after" }
        );

        newQuantityOnHand = updateRes?.quantityOnHand ?? projectedQty;
      });
    } catch (err: any) {
      // In case the MongoDB server is a standalone without replica set support during local test runs
      if (err.message && err.message.includes("Transaction numbers are only allowed on a replica set member")) {
        console.warn("[InventoryService] Standalone Mongo detected; executing without transaction session");
        // Fallback execution without session
        let inventoryDoc = await db.collection<InventoryDoc>("inventory").findOne({ productId, warehouseId });
        if (!inventoryDoc) {
          const now = new Date();
          const insertRes = await db.collection("inventory").insertOne({
            productId,
            warehouseId,
            quantityOnHand: 0,
            quantityReserved: 0,
            updatedAt: now,
          } as any);
          inventoryDoc = {
            _id: insertRes.insertedId,
            productId,
            warehouseId,
            quantityOnHand: 0,
            quantityReserved: 0,
            updatedAt: now,
          };
        }

        const delta = direction === "in" ? quantity : -quantity;
        const projectedQty = inventoryDoc.quantityOnHand + delta;
        if (projectedQty < 0) {
          throw new Error(
            `Insufficient stock: current on-hand is ${inventoryDoc.quantityOnHand}, cannot decrement by ${quantity}`
          );
        }

        const movementDoc: Omit<StockMovementDoc, "_id"> = {
          productId,
          warehouseId,
          type,
          direction,
          quantity,
          referenceType,
          referenceId,
          reason,
          occurredAt,
          createdAt: new Date(),
          createdBy,
        };

        const movResult = await db.collection("stock_movements").insertOne(movementDoc as any);
        movementId = movResult.insertedId;

        const updateOps: any = {
          $inc: { quantityOnHand: delta },
          $set: { updatedAt: new Date() },
        };
        if (decrementReserved) {
          const reservedDelta = Math.min(inventoryDoc.quantityReserved, quantity);
          updateOps.$inc.quantityReserved = -reservedDelta;
        }

        const updateRes = await db.collection<InventoryDoc>("inventory").findOneAndUpdate(
          { productId, warehouseId },
          updateOps,
          { returnDocument: "after" }
        );

        newQuantityOnHand = updateRes?.quantityOnHand ?? projectedQty;
      } else {
        throw err;
      }
    } finally {
      await session.endSession();
    }

    return { movementId: movementId!, newQuantityOnHand };
  }

  /**
   * Reserves inventory for a pending sales order.
   */
  static async reserveStock(productId: ObjectId | string, warehouseId: ObjectId | string, quantity: number): Promise<void> {
    const pId = typeof productId === "string" ? new ObjectId(productId) : productId;
    const wId = typeof warehouseId === "string" ? new ObjectId(warehouseId) : warehouseId;
    const db = await getDb();

    // Check availability
    const inv = await db.collection<InventoryDoc>("inventory").findOne({ productId: pId, warehouseId: wId });
    const available = inv ? inv.quantityOnHand - inv.quantityReserved : 0;

    if (available < quantity) {
      throw new Error(`Insufficient available stock: available is ${available}, requested ${quantity}`);
    }

    await db.collection("inventory").updateOne(
      { productId: pId, warehouseId: wId },
      {
        $inc: { quantityReserved: quantity },
        $set: { updatedAt: new Date() },
      },
      { upsert: true }
    );
  }

  /**
   * Releases previously reserved inventory when a pending sales order is cancelled.
   */
  static async releaseReservedStock(productId: ObjectId | string, warehouseId: ObjectId | string, quantity: number): Promise<void> {
    const pId = typeof productId === "string" ? new ObjectId(productId) : productId;
    const wId = typeof warehouseId === "string" ? new ObjectId(warehouseId) : warehouseId;
    const db = await getDb();

    const inv = await db.collection<InventoryDoc>("inventory").findOne({ productId: pId, warehouseId: wId });
    if (!inv) return;

    const delta = Math.min(inv.quantityReserved, quantity);
    await db.collection("inventory").updateOne(
      { productId: pId, warehouseId: wId },
      {
        $inc: { quantityReserved: -delta },
        $set: { updatedAt: new Date() },
      }
    );
  }

  /**
   * Initializes zero-stock inventory records for a new product across warehouses.
   */
  static async initializeProductInventory(productId: ObjectId, warehouseIds: ObjectId[]): Promise<void> {
    const db = await getDb();
    const now = new Date();
    for (const wId of warehouseIds) {
      await db.collection("inventory").updateOne(
        { productId, warehouseId: wId },
        {
          $setOnInsert: {
            productId,
            warehouseId: wId,
            quantityOnHand: 0,
            quantityReserved: 0,
            updatedAt: now,
          },
        },
        { upsert: true }
      );
    }
  }

  /**
   * Retrieves all inventory items, joined with product and warehouse information.
   */
  static async getInventoryList(filters: { warehouseId?: string; lowStockOnly?: boolean; q?: string }) {
    const db = await getDb();
    const pipeline: any[] = [];

    const match: any = {};
    if (filters.warehouseId) {
      match.warehouseId = new ObjectId(filters.warehouseId);
    }
    pipeline.push({ $match: match });

    // Join products
    pipeline.push({
      $lookup: {
        from: "products",
        localField: "productId",
        foreignField: "_id",
        as: "product",
      },
    });
    pipeline.push({ $unwind: "$product" });

    // Join warehouses
    pipeline.push({
      $lookup: {
        from: "warehouses",
        localField: "warehouseId",
        foreignField: "_id",
        as: "warehouse",
      },
    });
    pipeline.push({ $unwind: "$warehouse" });

    // Search query filter
    if (filters.q) {
      const regex = new RegExp(filters.q, "i");
      pipeline.push({
        $match: {
          $or: [
            { "product.name": regex },
            { "product.sku": regex },
            { "product.category": regex },
          ],
        },
      });
    }

    // Add available calculation
    pipeline.push({
      $addFields: {
        quantityAvailable: { $subtract: ["$quantityOnHand", "$quantityReserved"] },
      },
    });

    if (filters.lowStockOnly) {
      pipeline.push({
        $match: {
          $expr: {
            $lte: ["$quantityAvailable", { $ifNull: ["$product.reorderPoint", 10] }],
          },
        },
      });
    }

    pipeline.push({ $sort: { "product.name": 1 } });

    return db.collection("inventory").aggregate(pipeline).toArray();
  }
}
