import { ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb";
import { ProductDoc, ForecastDoc, InventoryDoc, WarehouseDoc, StockMovementDoc, SettingsDoc } from "@/types";
import { ForecastingEngine } from "@/lib/forecasting/engine";
import { ReorderCalculator } from "@/lib/reorder";
import { DailySalePoint } from "@/lib/forecasting/types";
import { format, subDays, eachDayOfInterval } from "date-fns";

export class ForecastService {
  /**
   * Recomputes forecasts for specified products or all active products.
   */
  static async recompute(productIds?: string[]): Promise<{ updated: number; tookMs: number }> {
    const startTime = Date.now();
    const db = await getDb();

    const match: any = { status: "active" };
    if (productIds && productIds.length > 0) {
      match._id = { $in: productIds.map((id) => new ObjectId(id)) };
    }

    const products = await db.collection<ProductDoc>("products").find(match).toArray();
    const historyDays = Number(process.env.FORECAST_HISTORY_DAYS || 180);
    const cutoffDate = subDays(new Date(), historyDays);

    let updated = 0;

    for (const product of products) {
      // 1. Fetch sales movements for this product in history window
      const salesMovements = await db
        .collection<StockMovementDoc>("stock_movements")
        .find({
          productId: product._id,
          type: "sale",
          direction: "out",
          occurredAt: { $gte: cutoffDate },
        })
        .toArray();

      // 2. Fetch current total stock across warehouses
      const inventoryDocs = await db
        .collection<InventoryDoc>("inventory")
        .find({ productId: product._id })
        .toArray();

      const currentStockTotal = inventoryDocs.reduce(
        (sum, inv) => sum + Math.max(0, inv.quantityOnHand - inv.quantityReserved),
        0
      );

      // 3. Build daily time-series with missing days filled with 0
      const salesByDay = new Map<string, number>();
      for (const m of salesMovements) {
        const dayStr = format(new Date(m.occurredAt), "yyyy-MM-dd");
        salesByDay.set(dayStr, (salesByDay.get(dayStr) || 0) + m.quantity);
      }

      const allDays = eachDayOfInterval({ start: cutoffDate, end: new Date() });
      const dailySeries: DailySalePoint[] = allDays.map((day) => {
        const key = format(day, "yyyy-MM-dd");
        return {
          date: key,
          quantity: salesByDay.get(key) || 0,
        };
      });

      // 4. Compute forecast using statistical model
      const result = ForecastingEngine.computeForecast({
        history: dailySeries,
        currentStockTotal,
        reorderQuantityDefault: product.reorderQuantityDefault || 30,
        horizonDays: 30,
      });

      // 5. Upsert to forecasts collection
      const now = new Date();
      await db.collection("forecasts").updateOne(
        { productId: product._id },
        {
          $set: {
            productId: product._id,
            dailyAvgDemand: result.dailyAvgDemand,
            weeklySeasonalityIndex: result.weeklySeasonalityIndex,
            trendSlopePerDay: result.trendSlopePerDay,
            predictedDemand30d: result.predictedDemand30d,
            predictedDailyDemand: result.predictedDailyDemand,
            currentStockTotal,
            predictedStockoutDate: result.predictedStockoutDate,
            modelConfidence: result.modelConfidence,
            dataPointsUsed: result.dataPointsUsed,
            computedAt: now,
          },
        },
        { upsert: true }
      );

      updated++;
    }

    const tookMs = Date.now() - startTime;
    return { updated, tookMs };
  }

  static async getByProductId(productId: string) {
    const db = await getDb();
    const pId = new ObjectId(productId);
    return db.collection<ForecastDoc>("forecasts").findOne({ productId: pId });
  }

  /**
   * Generates live ranked reorder suggestions.
   */
  static async getReorderSuggestions(urgencyFilter?: string) {
    const db = await getDb();

    const [products, forecasts, inventory, warehouses, settingsDoc] = await Promise.all([
      db.collection<ProductDoc>("products").find({ status: "active" }).toArray(),
      db.collection<ForecastDoc>("forecasts").find({}).toArray(),
      db.collection<InventoryDoc>("inventory").find({}).toArray(),
      db.collection<WarehouseDoc>("warehouses").find({}).toArray(),
      db.collection<SettingsDoc>("settings").findOne({ _id: "singleton" as any }),
    ]);

    const whMap = new Map(warehouses.map((w) => [w._id.toString(), w.code]));
    const fcMap = new Map(forecasts.map((f) => [f.productId.toString(), f]));

    const suggestions = [];

    for (const product of products) {
      const pInv = inventory.filter((inv) => inv.productId.equals(product._id));
      const inventoryByWarehouse = pInv.map((inv) => ({
        warehouseId: inv.warehouseId.toString(),
        warehouseCode: whMap.get(inv.warehouseId.toString()) || "EAST",
        quantityOnHand: inv.quantityOnHand,
        quantityReserved: inv.quantityReserved,
      }));

      const forecast = fcMap.get(product._id.toString()) || null;

      const suggestion = ReorderCalculator.computeSuggestion({
        product,
        forecast,
        inventoryByWarehouse,
        settings: (settingsDoc as any) || {},
      });

      if (suggestion && suggestion.urgency !== "healthy") {
        if (!urgencyFilter || urgencyFilter === "all" || suggestion.urgency === urgencyFilter) {
          suggestions.push(suggestion);
        }
      }
    }

    return ReorderCalculator.sortSuggestions(suggestions);
  }
}
