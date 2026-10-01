import { ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb";
import { ProductDoc, WarehouseDoc, InventoryDoc, StockMovementDoc, ForecastDoc, SettingsDoc } from "@/types";
import { ReorderCalculator } from "@/lib/reorder";
import { InventoryService } from "./inventory.service";
import Papa from "papaparse";

export interface ListProductsQuery {
  q?: string;
  category?: string;
  status?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}

export class ProductService {
  static async listProducts(query: ListProductsQuery) {
    const db = await getDb();
    const page = Math.max(1, query.page || 1);
    const pageSize = Math.max(1, Math.min(100, query.pageSize || 20));
    const skip = (page - 1) * pageSize;

    const match: any = {};
    if (query.category) {
      match.category = query.category;
    }
    if (query.status) {
      match.status = query.status;
    } else {
      match.status = "active";
    }

    if (query.q) {
      match.$or = [
        { name: { $regex: query.q, $options: "i" } },
        { sku: { $regex: query.q, $options: "i" } },
        { supplierName: { $regex: query.q, $options: "i" } },
      ];
    }

    const total = await db.collection("products").countDocuments(match);

    const products = await db
      .collection<ProductDoc>("products")
      .find(match)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(pageSize)
      .toArray();

    // Fetch inventory and forecasts to compute live totalStock and urgency
    const productIds = products.map((p) => p._id);
    const [allInventory, allForecasts, settingsDoc, warehouses] = await Promise.all([
      db.collection<InventoryDoc>("inventory").find({ productId: { $in: productIds } }).toArray(),
      db.collection<ForecastDoc>("forecasts").find({ productId: { $in: productIds } }).toArray(),
      db.collection<SettingsDoc>("settings").findOne({ _id: "singleton" as any }),
      db.collection<WarehouseDoc>("warehouses").find({}).toArray(),
    ]);

    const whMap = new Map(warehouses.map((w) => [w._id.toString(), w.code]));

    const items = products.map((product) => {
      const pInv = allInventory.filter((inv) => inv.productId.equals(product._id));
      const totalStock = pInv.reduce((sum, inv) => sum + inv.quantityOnHand, 0);
      const totalReserved = pInv.reduce((sum, inv) => sum + inv.quantityReserved, 0);
      const totalAvailable = totalStock - totalReserved;

      const pForecast = allForecasts.find((f) => f.productId.equals(product._id)) || null;

      const inventoryByWarehouse = pInv.map((inv) => ({
        warehouseId: inv.warehouseId.toString(),
        warehouseCode: whMap.get(inv.warehouseId.toString()) || "EAST",
        quantityOnHand: inv.quantityOnHand,
        quantityReserved: inv.quantityReserved,
      }));

      const suggestion = ReorderCalculator.computeSuggestion({
        product,
        forecast: pForecast,
        inventoryByWarehouse,
        settings: (settingsDoc as any) || {},
      });

      return {
        ...product,
        _id: product._id.toString(),
        totalStock,
        totalReserved,
        totalAvailable,
        urgency: suggestion?.urgency || "healthy",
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

  static async getProductById(id: string) {
    const db = await getDb();
    const objId = new ObjectId(id);

    const product = await db.collection<ProductDoc>("products").findOne({ _id: objId });
    if (!product) return null;

    const [warehouses, inventory, recentMovements, forecast, settingsDoc] = await Promise.all([
      db.collection<WarehouseDoc>("warehouses").find({}).toArray(),
      db.collection<InventoryDoc>("inventory").find({ productId: objId }).toArray(),
      db.collection<StockMovementDoc>("stock_movements")
        .find({ productId: objId })
        .sort({ occurredAt: -1 })
        .limit(20)
        .toArray(),
      db.collection<ForecastDoc>("forecasts").findOne({ productId: objId }),
      db.collection<SettingsDoc>("settings").findOne({ _id: "singleton" as any }),
    ]);

    const whMap = new Map(warehouses.map((w) => [w._id.toString(), w]));

    const stockBreakdown = warehouses.map((wh) => {
      const inv = inventory.find((i) => i.warehouseId.equals(wh._id));
      const onHand = inv?.quantityOnHand ?? 0;
      const reserved = inv?.quantityReserved ?? 0;
      return {
        warehouseId: wh._id.toString(),
        code: wh.code,
        name: wh.name,
        quantityOnHand: onHand,
        quantityReserved: reserved,
        quantityAvailable: Math.max(0, onHand - reserved),
      };
    });

    const suggestion = ReorderCalculator.computeSuggestion({
      product,
      forecast,
      inventoryByWarehouse: stockBreakdown.map((s) => ({
        warehouseId: s.warehouseId,
        warehouseCode: s.code,
        quantityOnHand: s.quantityOnHand,
        quantityReserved: s.quantityReserved,
      })),
      settings: (settingsDoc as any) || {},
    });

    return {
      product: { ...product, _id: product._id.toString() },
      stockBreakdown,
      recentMovements: recentMovements.map((m) => ({
        ...m,
        _id: m._id.toString(),
        productId: m.productId.toString(),
        warehouseId: m.warehouseId.toString(),
        warehouseName: whMap.get(m.warehouseId.toString())?.name || "Warehouse",
      })),
      forecast: forecast ? { ...forecast, _id: forecast._id.toString(), productId: forecast.productId.toString() } : null,
      reorderSuggestion: suggestion,
    };
  }

  static async createProduct(data: any) {
    const db = await getDb();
    const existing = await db.collection("products").findOne({ sku: data.sku.toUpperCase().trim() });
    if (existing) {
      throw new Error(`A product with SKU "${data.sku}" already exists`);
    }

    const now = new Date();
    const productDoc: Omit<ProductDoc, "_id"> = {
      sku: data.sku.toUpperCase().trim(),
      name: data.name.trim(),
      category: data.category,
      description: data.description || null,
      costPrice: Number(data.costPrice),
      sellPrice: Number(data.sellPrice),
      supplierName: data.supplierName || null,
      supplierLeadTimeDays: data.supplierLeadTimeDays ? Number(data.supplierLeadTimeDays) : 7,
      reorderPoint: data.reorderPoint ? Number(data.reorderPoint) : 10,
      reorderQuantityDefault: data.reorderQuantityDefault ? Number(data.reorderQuantityDefault) : 30,
      imageUrl: data.imageUrl || null,
      status: data.status || "active",
      createdAt: now,
      updatedAt: now,
    };

    const res = await db.collection("products").insertOne(productDoc as any);
    const newId = res.insertedId;

    // Initialize inventory records for each existing warehouse with 0 stock via InventoryService
    const warehouses = await db.collection<WarehouseDoc>("warehouses").find({}).toArray();
    await InventoryService.initializeProductInventory(newId, warehouses.map((w) => w._id));

    return { ...productDoc, _id: newId.toString() };
  }

  static async updateProduct(id: string, data: any) {
    const db = await getDb();
    const objId = new ObjectId(id);

    const updateFields: any = { updatedAt: new Date() };
    if (data.name !== undefined) updateFields.name = data.name.trim();
    if (data.category !== undefined) updateFields.category = data.category;
    if (data.description !== undefined) updateFields.description = data.description;
    if (data.costPrice !== undefined) updateFields.costPrice = Number(data.costPrice);
    if (data.sellPrice !== undefined) updateFields.sellPrice = Number(data.sellPrice);
    if (data.supplierName !== undefined) updateFields.supplierName = data.supplierName;
    if (data.supplierLeadTimeDays !== undefined) updateFields.supplierLeadTimeDays = Number(data.supplierLeadTimeDays);
    if (data.reorderPoint !== undefined) updateFields.reorderPoint = Number(data.reorderPoint);
    if (data.reorderQuantityDefault !== undefined) updateFields.reorderQuantityDefault = Number(data.reorderQuantityDefault);
    if (data.imageUrl !== undefined) updateFields.imageUrl = data.imageUrl;
    if (data.status !== undefined) updateFields.status = data.status;

    await db.collection("products").updateOne({ _id: objId }, { $set: updateFields });
    return this.getProductById(id);
  }

  static async archiveProduct(id: string) {
    const db = await getDb();
    const objId = new ObjectId(id);
    await db.collection("products").updateOne(
      { _id: objId },
      { $set: { status: "archived", updatedAt: new Date() } }
    );
    return { success: true };
  }

  static async importCsv(csvString: string, dryRun = false) {
    const parsed = Papa.parse(csvString, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: true,
    });

    const rows = parsed.data as any[];
    const errors: { row: number; message: string }[] = [];
    const validProducts: any[] = [];

    const db = await getDb();
    const existingSkus = new Set(
      (await db.collection("products").find({}, { projection: { sku: 1 } }).toArray()).map((p) => p.sku)
    );

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNum = i + 2; // account for header

      if (!row.sku) {
        errors.push({ row: rowNum, message: "Missing required SKU" });
        continue;
      }
      const sku = String(row.sku).toUpperCase().trim();
      if (existingSkus.has(sku)) {
        errors.push({ row: rowNum, message: `SKU '${sku}' already exists` });
        continue;
      }

      if (!row.name) {
        errors.push({ row: rowNum, message: "Missing required name" });
        continue;
      }

      const category = (row.category || "apparel").toLowerCase();
      if (!["apparel", "footwear", "camping_gear", "accessories"].includes(category)) {
        errors.push({ row: rowNum, message: `Invalid category: '${row.category}'` });
        continue;
      }

      const costPrice = Number(row.costPrice ?? 0);
      const sellPrice = Number(row.sellPrice ?? 0);
      if (costPrice < 0 || sellPrice < 0) {
        errors.push({ row: rowNum, message: "Prices must be positive numbers" });
        continue;
      }

      validProducts.push({
        sku,
        name: String(row.name).trim(),
        category,
        description: row.description || null,
        costPrice,
        sellPrice,
        supplierName: row.supplierName || null,
        supplierLeadTimeDays: Number(row.supplierLeadTimeDays ?? 7),
        reorderPoint: Number(row.reorderPoint ?? 10),
        reorderQuantityDefault: Number(row.reorderQuantityDefault ?? 30),
        status: "active",
      });
      existingSkus.add(sku); // avoid duplicate within same CSV
    }

    if (dryRun) {
      return {
        dryRun: true,
        validCount: validProducts.length,
        errorCount: errors.length,
        errors,
        preview: validProducts.slice(0, 5),
      };
    }

    let createdCount = 0;
    for (const prod of validProducts) {
      await this.createProduct(prod);
      createdCount++;
    }

    return {
      created: createdCount,
      errors,
    };
  }
}
