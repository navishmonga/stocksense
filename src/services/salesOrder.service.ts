import { ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb";
import { SalesOrderDoc, SOStatus, WarehouseDoc, ProductDoc, InventoryDoc } from "@/types";
import { getNextReference } from "@/lib/counters";
import { InventoryService } from "./inventory.service";

export class SalesOrderService {
  static async list(filters: { status?: string; warehouseId?: string; q?: string; page?: number; pageSize?: number }) {
    const db = await getDb();
    const page = Math.max(1, filters.page || 1);
    const pageSize = Math.max(1, Math.min(100, filters.pageSize || 20));
    const skip = (page - 1) * pageSize;

    const match: any = {};
    if (filters.status && filters.status !== "all") {
      match.status = filters.status;
    }
    if (filters.warehouseId) {
      match.warehouseId = new ObjectId(filters.warehouseId);
    }
    if (filters.q) {
      match.$or = [
        { reference: { $regex: filters.q, $options: "i" } },
        { customerName: { $regex: filters.q, $options: "i" } },
      ];
    }

    const total = await db.collection("sales_orders").countDocuments(match);
    const orders = await db
      .collection<SalesOrderDoc>("sales_orders")
      .find(match)
      .sort({ orderedAt: -1 })
      .skip(skip)
      .limit(pageSize)
      .toArray();

    const [warehouses, products] = await Promise.all([
      db.collection<WarehouseDoc>("warehouses").find({}).toArray(),
      db.collection<ProductDoc>("products").find({}).toArray(),
    ]);

    const whMap = new Map(warehouses.map((w) => [w._id.toString(), w]));
    const prodMap = new Map(products.map((p) => [p._id.toString(), p]));

    const items = orders.map((so) => {
      const totalAmount = so.lineItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
      const totalUnits = so.lineItems.reduce((sum, item) => sum + item.quantity, 0);

      return {
        ...so,
        _id: so._id.toString(),
        warehouseId: so.warehouseId.toString(),
        warehouseName: whMap.get(so.warehouseId.toString())?.name || "Warehouse",
        warehouseCode: whMap.get(so.warehouseId.toString())?.code || "EAST",
        totalAmount: Number(totalAmount.toFixed(2)),
        totalUnits,
        lineCount: so.lineItems.length,
        lineItems: so.lineItems.map((li) => ({
          ...li,
          productId: li.productId.toString(),
          productName: prodMap.get(li.productId.toString())?.name || "Product",
          sku: prodMap.get(li.productId.toString())?.sku || "",
        })),
      };
    });

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  static async getById(id: string) {
    const db = await getDb();
    const so = await db.collection<SalesOrderDoc>("sales_orders").findOne({ _id: new ObjectId(id) });
    if (!so) return null;

    const [warehouse, products] = await Promise.all([
      db.collection<WarehouseDoc>("warehouses").findOne({ _id: so.warehouseId }),
      db.collection<ProductDoc>("products").find({}).toArray(),
    ]);

    const prodMap = new Map(products.map((p) => [p._id.toString(), p]));
    const totalAmount = so.lineItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);

    return {
      ...so,
      _id: so._id.toString(),
      warehouseId: so.warehouseId.toString(),
      warehouseName: warehouse?.name || "Warehouse",
      warehouseCode: warehouse?.code || "EAST",
      totalAmount: Number(totalAmount.toFixed(2)),
      lineItems: so.lineItems.map((li) => ({
        ...li,
        productId: li.productId.toString(),
        productName: prodMap.get(li.productId.toString())?.name || "Product",
        sku: prodMap.get(li.productId.toString())?.sku || "",
      })),
    };
  }

  static async create(data: {
    customerName: string;
    warehouseId: string;
    lineItems: { productId: string; quantity: number; unitPrice: number }[];
    orderedAt?: string | null;
    createdBy?: string;
  }) {
    const db = await getDb();
    const reference = await getNextReference("sales_order");
    const now = new Date();
    const wId = new ObjectId(data.warehouseId);

    // Verify stock availability and reserve
    const shortItems: { productId: string; productName: string; available: number; requested: number }[] = [];

    for (const item of data.lineItems) {
      const pId = new ObjectId(item.productId);
      const [inv, prod] = await Promise.all([
        db.collection<InventoryDoc>("inventory").findOne({ productId: pId, warehouseId: wId }),
        db.collection<ProductDoc>("products").findOne({ _id: pId }),
      ]);
      const available = inv ? inv.quantityOnHand - inv.quantityReserved : 0;
      if (available < item.quantity) {
        shortItems.push({
          productId: item.productId,
          productName: prod?.name || "Item",
          available,
          requested: item.quantity,
        });
      }
    }

    if (shortItems.length > 0) {
      const error: any = new Error("Insufficient stock to fulfill order");
      error.status = 422;
      error.code = "INSUFFICIENT_STOCK";
      error.shortItems = shortItems;
      throw error;
    }

    // Reserve stock
    for (const item of data.lineItems) {
      await InventoryService.reserveStock(item.productId, data.warehouseId, item.quantity);
    }

    const soDoc: Omit<SalesOrderDoc, "_id"> = {
      reference,
      customerName: data.customerName.trim(),
      warehouseId: wId,
      status: "pending",
      lineItems: data.lineItems.map((li) => ({
        productId: new ObjectId(li.productId),
        quantity: Number(li.quantity),
        unitPrice: Number(li.unitPrice),
      })),
      orderedAt: data.orderedAt ? new Date(data.orderedAt) : now,
      createdBy: data.createdBy || "system",
      createdAt: now,
      updatedAt: now,
    };

    const res = await db.collection("sales_orders").insertOne(soDoc as any);
    return { ...soDoc, _id: res.insertedId.toString() };
  }

  static async fulfill(id: string, fulfilledBy: string) {
    const db = await getDb();
    const so = await db.collection<SalesOrderDoc>("sales_orders").findOne({ _id: new ObjectId(id) });
    if (!so) throw new Error("Sales order not found");

    if (so.status !== "pending") {
      throw new Error(`Cannot fulfill a sales order in "${so.status}" status.`);
    }

    // Re-verify actual quantityOnHand before fulfilling per §13.3
    const shortItems: { productId: string; productName: string; onHand: number; requested: number }[] = [];
    for (const line of so.lineItems) {
      const [inv, prod] = await Promise.all([
        db.collection<InventoryDoc>("inventory").findOne({ productId: line.productId, warehouseId: so.warehouseId }),
        db.collection<ProductDoc>("products").findOne({ _id: line.productId }),
      ]);
      const onHand = inv?.quantityOnHand ?? 0;
      if (onHand < line.quantity) {
        shortItems.push({
          productId: line.productId.toString(),
          productName: prod?.name || "Item",
          onHand,
          requested: line.quantity,
        });
      }
    }

    if (shortItems.length > 0) {
      const error: any = new Error("Cannot fulfill sales order: insufficient stock on hand");
      error.status = 422;
      error.code = "INSUFFICIENT_STOCK";
      error.shortItems = shortItems;
      throw error;
    }

    const now = new Date();
    // Execute stock movements: decrement onHand AND reserved
    for (const line of so.lineItems) {
      await InventoryService.applyMovement({
        productId: line.productId,
        warehouseId: so.warehouseId,
        type: "sale",
        direction: "out",
        quantity: line.quantity,
        referenceType: "sales_order",
        referenceId: so._id,
        reason: `Fulfilled on ${so.reference}`,
        occurredAt: now,
        createdBy: fulfilledBy,
        decrementReserved: true,
      });
    }

    await db.collection("sales_orders").updateOne(
      { _id: so._id },
      { $set: { status: "fulfilled", updatedAt: now } }
    );

    return this.getById(id);
  }

  static async ship(id: string) {
    const db = await getDb();
    const so = await db.collection<SalesOrderDoc>("sales_orders").findOne({ _id: new ObjectId(id) });
    if (!so) throw new Error("Sales order not found");

    if (so.status !== "fulfilled") {
      throw new Error(`Cannot ship an order in "${so.status}" status. Fulfill it first.`);
    }

    await db.collection("sales_orders").updateOne(
      { _id: new ObjectId(id) },
      { $set: { status: "shipped", updatedAt: new Date() } }
    );

    return this.getById(id);
  }

  static async cancel(id: string) {
    const db = await getDb();
    const so = await db.collection<SalesOrderDoc>("sales_orders").findOne({ _id: new ObjectId(id) });
    if (!so) throw new Error("Sales order not found");

    if (so.status !== "pending") {
      throw new Error(`Cannot cancel a sales order in "${so.status}" status.`);
    }

    // Release reservations
    for (const line of so.lineItems) {
      await InventoryService.releaseReservedStock(line.productId, so.warehouseId, line.quantity);
    }

    await db.collection("sales_orders").updateOne(
      { _id: new ObjectId(id) },
      { $set: { status: "cancelled", updatedAt: new Date() } }
    );

    return { success: true };
  }
}
