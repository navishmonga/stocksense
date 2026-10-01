import { ProductDoc, ForecastDoc, SettingsDoc, Urgency, ReorderSuggestion, WarehouseDoc, WarehouseCode } from "@/types";
import { addDays, format, differenceInDays } from "date-fns";

export interface ComputeReorderParams {
  product: ProductDoc;
  forecast: ForecastDoc | null;
  inventoryByWarehouse: { warehouseId: string; warehouseCode: WarehouseCode; quantityOnHand: number; quantityReserved: number }[];
  settings: Partial<SettingsDoc>;
  today?: Date;
}

export function roundUpToNearest(val: number, step = 5): number {
  return Math.ceil(val / step) * step;
}

export class ReorderCalculator {
  static computeSuggestion(params: ComputeReorderParams): ReorderSuggestion | null {
    const { product, forecast, inventoryByWarehouse, settings, today = new Date() } = params;

    // 1. Current available stock across all warehouses
    const currentStock = inventoryByWarehouse.reduce(
      (sum, inv) => sum + Math.max(0, inv.quantityOnHand - inv.quantityReserved),
      0
    );

    // 2. Lead time & safety stock
    const leadTimeDays = product.supplierLeadTimeDays ?? settings.defaultLeadTimeDays ?? 7;
    const safetyStockDays = settings.defaultSafetyStockDays ?? 5;

    const dailyAvgDemand = forecast?.dailyAvgDemand ?? (product.reorderQuantityDefault ? product.reorderQuantityDefault / 30 : 1);

    // 3. Demand during lead time
    let demandDuringLeadTime = 0;
    if (forecast?.predictedDailyDemand && forecast.predictedDailyDemand.length > 0) {
      const sliceEnd = Math.min(leadTimeDays, forecast.predictedDailyDemand.length);
      for (let i = 0; i < sliceEnd; i++) {
        demandDuringLeadTime += forecast.predictedDailyDemand[i].expected;
      }
    } else {
      demandDuringLeadTime = dailyAvgDemand * leadTimeDays;
    }
    demandDuringLeadTime = Number(demandDuringLeadTime.toFixed(1));

    // 4. Safety stock & reorder threshold
    const safetyStock = Number((dailyAvgDemand * safetyStockDays).toFixed(1));
    const reorderThreshold = Number((demandDuringLeadTime + safetyStock).toFixed(1));
    const manualReorderPoint = product.reorderPoint ?? 10;

    // 5. Determine Urgency
    let urgency: Urgency = "healthy";
    if (currentStock <= demandDuringLeadTime) {
      urgency = "critical";
    } else if (currentStock <= reorderThreshold) {
      urgency = "warning";
    } else if (currentStock <= manualReorderPoint) {
      urgency = "watch";
    } else {
      urgency = "healthy";
    }

    // 6. Days until stockout & Suggested order-by date
    let daysUntilStockout: number | null = null;
    let predictedStockoutDateStr: string | null = null;

    if (forecast?.predictedStockoutDate) {
      const stockoutDate = new Date(forecast.predictedStockoutDate);
      daysUntilStockout = Math.max(0, differenceInDays(stockoutDate, today));
      predictedStockoutDateStr = format(stockoutDate, "yyyy-MM-dd");
    } else if (dailyAvgDemand > 0) {
      daysUntilStockout = Math.floor(currentStock / dailyAvgDemand);
      predictedStockoutDateStr = format(addDays(today, daysUntilStockout), "yyyy-MM-dd");
    }

    const daysUntilOrderBy = daysUntilStockout !== null ? Math.max(0, daysUntilStockout - leadTimeDays) : 0;
    const suggestedOrderByDate = format(addDays(today, daysUntilOrderBy), "yyyy-MM-dd");

    // 7. Suggested quantity
    const defaultReorderQty = product.reorderQuantityDefault ?? 30;
    const predicted30d = forecast?.predictedDemand30d ?? dailyAvgDemand * 30;
    const needed = predicted30d + safetyStock - currentStock;
    const rawSuggested = Math.max(defaultReorderQty, needed);
    const suggestedQuantity = roundUpToNearest(rawSuggested, 5);

    // 8. Preferred warehouse: warehouse with the lowest stock for this product
    let preferredWarehouseId = inventoryByWarehouse[0]?.warehouseId || "";
    let preferredWarehouseCode: WarehouseCode = inventoryByWarehouse[0]?.warehouseCode || "EAST";
    let minStock = Infinity;

    for (const inv of inventoryByWarehouse) {
      const available = inv.quantityOnHand - inv.quantityReserved;
      if (available < minStock) {
        minStock = available;
        preferredWarehouseId = inv.warehouseId;
        preferredWarehouseCode = inv.warehouseCode;
      }
    }

    return {
      productId: product._id.toString(),
      sku: product.sku,
      name: product.name,
      category: product.category,
      supplierName: product.supplierName || "Default Supplier",
      currentStock,
      demandDuringLeadTime,
      safetyStock,
      reorderThreshold,
      predictedStockoutDate: predictedStockoutDateStr,
      daysUntilStockout,
      suggestedOrderByDate,
      suggestedQuantity,
      urgency,
      preferredWarehouseId,
      preferredWarehouseCode,
      unitCost: product.costPrice,
      modelConfidence: forecast?.modelConfidence ?? "medium",
    };
  }

  /**
   * Sorts suggestions by urgency (critical -> warning -> watch -> healthy), then by earliest order-by date.
   */
  static sortSuggestions(suggestions: ReorderSuggestion[]): ReorderSuggestion[] {
    const urgencyWeight: Record<Urgency, number> = {
      critical: 0,
      warning: 1,
      watch: 2,
      healthy: 3,
    };

    return [...suggestions].sort((a, b) => {
      const uDiff = urgencyWeight[a.urgency] - urgencyWeight[b.urgency];
      if (uDiff !== 0) return uDiff;
      return a.suggestedOrderByDate.localeCompare(b.suggestedOrderByDate);
    });
  }
}
