import { ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb";
import { PurchaseOrderDoc, POStatus, WarehouseDoc, ProductDoc } from "@/types";
import { getNextReference } from "@/lib/counters";
import { InventoryService } from "./inventory.service";

export class PurchaseOrderService {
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
        { supplierName: { $regex: filters.q, $options: "i" } },
      ];
    }

    const total = await db.collection("purchase_orders").countDocuments(match);
    const orders = await db
      .collection<PurchaseOrderDoc>("purchase_orders")
      .find(match)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(pageSize)
      .toArray();

    const [warehouses, products] = await Promise.all([
      db.collection<WarehouseDoc>("warehouses").find({}).toArray(),
      db.collection<ProductDoc>("products").find({}).toArray(),
    ]);

    const whMap = new Map(warehouses.map((w) => [w._id.toString(), w]));
    const prodMap = new Map(products.map((p) => [p._id.toString(), p]));

    const items = orders.map((po) => {
      const totalCost = po.lineItems.reduce((sum, item) => sum + item.quantityOrdered * item.unitCost, 0);
      const totalOrderedQty = po.lineItems.reduce((sum, item) => sum + item.quantityOrdered, 0);
      const totalReceivedQty = po.lineItems.reduce((sum, item) => sum + item.quantityReceived, 0);

      return {
        ...po,
        _id: po._id.toString(),
        warehouseId: po.warehouseId.toString(),
        warehouseName: whMap.get(po.warehouseId.toString())?.name || "Warehouse",
        warehouseCode: whMap.get(po.warehouseId.toString())?.code || "EAST",
        totalCost: Number(totalCost.toFixed(2)),
        totalOrderedQty,
        totalReceivedQty,
        lineCount: po.lineItems.length,
        lineItems: po.lineItems.map((li) => ({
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
    const po = await db.collection<PurchaseOrderDoc>("purchase_orders").findOne({ _id: new ObjectId(id) });
    if (!po) return null;

    const [warehouse, products] = await Promise.all([
      db.collection<WarehouseDoc>("warehouses").findOne({ _id: po.warehouseId }),
      db.collection<ProductDoc>("products").find({}).toArray(),
    ]);

    const prodMap = new Map(products.map((p) => [p._id.toString(), p]));
    const totalCost = po.lineItems.reduce((sum, item) => sum + item.quantityOrdered * item.unitCost, 0);

    return {
      ...po,
      _id: po._id.toString(),
      warehouseId: po.warehouseId.toString(),
      warehouseName: warehouse?.name || "Warehouse",
      warehouseCode: warehouse?.code || "EAST",
      totalCost: Number(totalCost.toFixed(2)),
      lineItems: po.lineItems.map((li) => ({
        ...li,
        productId: li.productId.toString(),
        productName: prodMap.get(li.productId.toString())?.name || "Product",
        sku: prodMap.get(li.productId.toString())?.sku || "",
        remainingToReceive: Math.max(0, li.quantityOrdered - li.quantityReceived),
      })),
    };
  }

  static async create(data: {
    supplierName: string;
    warehouseId: string;
    lineItems: { productId: string; quantityOrdered: number; unitCost: number }[];
    expectedDate?: string | null;
    notes?: string | null;
    createdBy?: string;
  }) {
    const db = await getDb();
    const reference = await getNextReference("purchase_order");
    const now = new Date();

    const poDoc: Omit<PurchaseOrderDoc, "_id"> = {
      reference,
      supplierName: data.supplierName.trim(),
      warehouseId: new ObjectId(data.warehouseId),
      status: "draft",
      lineItems: data.lineItems.map((li) => ({
        productId: new ObjectId(li.productId),
        quantityOrdered: Number(li.quantityOrdered),
        quantityReceived: 0,
        unitCost: Number(li.unitCost),
      })),
      expectedDate: data.expectedDate ? new Date(data.expectedDate) : null,
      notes: data.notes || null,
      createdBy: data.createdBy || "system",
      createdAt: now,
      updatedAt: now,
    };

    const res = await db.collection("purchase_orders").insertOne(poDoc as any);
    return { ...poDoc, _id: res.insertedId.toString() };
  }

  static async updateStatus(id: string, newStatus: POStatus) {
    const db = await getDb();
    const po = await db.collection<PurchaseOrderDoc>("purchase_orders").findOne({ _id: new ObjectId(id) });
    if (!po) throw new Error("Purchase order not found");

    if (po.status === "cancelled" || po.status === "received") {
      throw new Error(`Cannot change status of a ${po.status} purchase order`);
    }

    await db.collection("purchase_orders").updateOne(
      { _id: new ObjectId(id) },
      { $set: { status: newStatus, updatedAt: new Date() } }
    );

    return this.getById(id);
  }

  static async receiveItems(
    id: string,
    receivedItems: { productId: string; quantityReceivedNow: number }[],
    receivedBy: string
  ) {
    const db = await getDb();
    const po = await db.collection<PurchaseOrderDoc>("purchase_orders").findOne({ _id: new ObjectId(id) });
    if (!po) throw new Error("Purchase order not found");

    if (po.status === "draft") {
      throw new Error("Cannot receive items for a PO in draft status. Mark as 'ordered' first.");
    }
    if (po.status === "cancelled" || po.status === "received") {
      throw new Error(`Cannot receive items for a ${po.status} purchase order.`);
    }

    const updatedLineItems = [...po.lineItems];
    const now = new Date();

    for (const item of receivedItems) {
      if (item.quantityReceivedNow <= 0) continue;

      const pId = new ObjectId(item.productId);
      const lineIndex = updatedLineItems.findIndex((li) => li.productId.equals(pId));
      if (lineIndex === -1) {
        throw new Error(`Product ${item.productId} is not part of this purchase order.`);
      }

      const line = updatedLineItems[lineIndex];
      const remaining = line.quantityOrdered - line.quantityReceived;
      if (item.quantityReceivedNow > remaining) {
        throw new Error(
          `Cannot receive ${item.quantityReceivedNow} units. Only ${remaining} remaining for this item.`
        );
      }

      // Record movement via inventory service (ledger + inventory snapshot transaction)
      await InventoryService.applyMovement({
        productId: line.productId,
        warehouseId: po.warehouseId,
        type: "purchase_receipt",
        direction: "in",
        quantity: item.quantityReceivedNow,
        referenceType: "purchase_order",
        referenceId: po._id,
        reason: `Received on ${po.reference}`,
        occurredAt: now,
        createdBy: receivedBy,
      });

      updatedLineItems[lineIndex].quantityReceived += item.quantityReceivedNow;
    }

    // Determine new status
    const allCompleted = updatedLineItems.every((li) => li.quantityReceived >= li.quantityOrdered);
    const anyReceived = updatedLineItems.some((li) => li.quantityReceived > 0);
    const newStatus: POStatus = allCompleted ? "received" : anyReceived ? "partially_received" : po.status;

    await db.collection("purchase_orders").updateOne(
      { _id: po._id },
      {
        $set: {
          lineItems: updatedLineItems,
          status: newStatus,
          updatedAt: now,
        },
      }
    );

    return this.getById(id);
  }

  static async cancel(id: string) {
    const db = await getDb();
    const po = await db.collection<PurchaseOrderDoc>("purchase_orders").findOne({ _id: new ObjectId(id) });
    if (!po) throw new Error("Purchase order not found");

    if (po.status !== "draft" && po.status !== "ordered") {
      throw new Error(`Cannot cancel purchase order with status "${po.status}"`);
    }

    await db.collection("purchase_orders").updateOne(
      { _id: new ObjectId(id) },
      { $set: { status: "cancelled", updatedAt: new Date() } }
    );

    return { success: true };
  }
}
