import { ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb";
import { subDays, format } from "date-fns";

export class AnalyticsService {
  /**
   * KPI Overview cards
   */
  static async getOverview() {
    const db = await getDb();
    const now = new Date();
    const thirtyDaysAgo = subDays(now, 30);

    // 1. Total Stock Value: sum(inventory.quantityOnHand * product.costPrice)
    const stockValuePipeline = [
      {
        $lookup: {
          from: "products",
          localField: "productId",
          foreignField: "_id",
          as: "product",
        },
      },
      { $unwind: "$product" },
      { $match: { "product.status": "active" } },
      {
        $group: {
          _id: null,
          totalStockValue: { $sum: { $multiply: ["$quantityOnHand", "$product.costPrice"] } },
          totalUnitsOnHand: { $sum: "$quantityOnHand" },
        },
      },
    ];
    const stockValueRes = await db.collection("inventory").aggregate(stockValuePipeline).toArray();
    const totalStockValue = Number((stockValueRes[0]?.totalStockValue || 0).toFixed(2));
    const totalUnitsOnHand = stockValueRes[0]?.totalUnitsOnHand || 0;

    // 2. Open Purchase Orders count (draft, ordered, partially_received)
    const openPOCount = await db.collection("purchase_orders").countDocuments({
      status: { $in: ["ordered", "partially_received"] },
    });

    // 3. Pending Sales Orders count
    const pendingSOCount = await db.collection("sales_orders").countDocuments({
      status: "pending",
    });

    // 4. 30-Day Revenue: sum of line items for fulfilled/shipped orders
    const revenuePipeline = [
      {
        $match: {
          status: { $in: ["fulfilled", "shipped"] },
          orderedAt: { $gte: thirtyDaysAgo },
        },
      },
      { $unwind: "$lineItems" },
      {
        $group: {
          _id: null,
          revenue30d: { $sum: { $multiply: ["$lineItems.quantity", "$lineItems.unitPrice"] } },
          itemsSold30d: { $sum: "$lineItems.quantity" },
          orderCount: { $addToSet: "$_id" },
        },
      },
    ];
    const revenueRes = await db.collection("sales_orders").aggregate(revenuePipeline).toArray();
    const revenue30d = Number((revenueRes[0]?.revenue30d || 0).toFixed(2));
    const itemsSold30d = revenueRes[0]?.itemsSold30d || 0;
    const orderCount30d = revenueRes[0]?.orderCount?.length || 0;
    const avgSaleValue = orderCount30d > 0 ? Number((revenue30d / orderCount30d).toFixed(2)) : 0;
    const avgItemsPerSale = orderCount30d > 0 ? Number((itemsSold30d / orderCount30d).toFixed(1)) : 0;

    // 5. SKUs at risk (predicted stockout in the next 14 days or below reorder threshold)
    const criticalForecastCount = await db.collection("forecasts").countDocuments({
      predictedStockoutDate: { $lte: subDays(now, -14), $ne: null },
    });

    return {
      totalStockValue,
      totalUnitsOnHand,
      openPOCount,
      pendingSOCount,
      revenue30d,
      avgSaleValue,
      avgItemsPerSale,
      criticalForecastCount,
    };
  }

  /**
   * Top 10 moving SKUs by sales quantity
   */
  static async getTopMovers(days = 30) {
    const db = await getDb();
    const cutoff = subDays(new Date(), days);

    const pipeline = [
      {
        $match: {
          type: "sale",
          direction: "out",
          occurredAt: { $gte: cutoff },
        },
      },
      {
        $group: {
          _id: "$productId",
          totalQuantitySold: { $sum: "$quantity" },
        },
      },
      { $sort: { totalQuantitySold: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: "products",
          localField: "_id",
          foreignField: "_id",
          as: "product",
        },
      },
      { $unwind: "$product" },
      {
        $project: {
          _id: 1,
          productId: { $toString: "$_id" },
          name: "$product.name",
          sku: "$product.sku",
          category: "$product.category",
          totalQuantitySold: 1,
          revenueGenerated: { $multiply: ["$totalQuantitySold", "$product.sellPrice"] },
        },
      },
    ];

    return db.collection("stock_movements").aggregate(pipeline).toArray();
  }

  /**
   * Stock value by category
   */
  static async getCategoryMix() {
    const db = await getDb();

    const pipeline = [
      {
        $lookup: {
          from: "products",
          localField: "productId",
          foreignField: "_id",
          as: "product",
        },
      },
      { $unwind: "$product" },
      { $match: { "product.status": "active" } },
      {
        $group: {
          _id: "$product.category",
          stockValue: { $sum: { $multiply: ["$quantityOnHand", "$product.costPrice"] } },
          totalUnits: { $sum: "$quantityOnHand" },
          skuCount: { $addToSet: "$product._id" },
        },
      },
      {
        $project: {
          category: "$_id",
          stockValue: { $round: ["$stockValue", 2] },
          totalUnits: 1,
          skuCount: { $size: "$skuCount" },
        },
      },
      { $sort: { stockValue: -1 } },
    ];

    return db.collection("inventory").aggregate(pipeline).toArray();
  }

  /**
   * Top SKUs at imminent risk of stockout
   */
  static async getStockoutRisk(limit = 8) {
    const db = await getDb();

    const pipeline = [
      {
        $match: {
          predictedStockoutDate: { $ne: null },
        },
      },
      { $sort: { predictedStockoutDate: 1 } },
      { $limit: limit },
      {
        $lookup: {
          from: "products",
          localField: "productId",
          foreignField: "_id",
          as: "product",
        },
      },
      { $unwind: "$product" },
      {
        $project: {
          _id: 1,
          productId: { $toString: "$productId" },
          name: "$product.name",
          sku: "$product.sku",
          category: "$product.category",
          currentStockTotal: 1,
          dailyAvgDemand: 1,
          predictedStockoutDate: 1,
          modelConfidence: 1,
        },
      },
    ];

    return db.collection("forecasts").aggregate(pipeline).toArray();
  }

  /**
   * Daily sales and revenue timeline for charts
   */
  static async getSalesTimeline(days = 30, month?: string) {
    const db = await getDb();
    let dateFilter: { $gte: Date; $lt?: Date };

    if (month && /^\d{4}-\d{2}$/.test(month)) {
      const [yearStr, monthStr] = month.split("-");
      const year = Number(yearStr);
      const monthIndex = Number(monthStr) - 1;
      const startDate = new Date(Date.UTC(year, monthIndex, 1));
      const endDate = new Date(Date.UTC(year, monthIndex + 1, 1));
      dateFilter = { $gte: startDate, $lt: endDate };
    } else {
      dateFilter = { $gte: subDays(new Date(), days) };
    }

    const pipeline = [
      {
        $match: {
          type: "sale",
          direction: "out",
          occurredAt: dateFilter,
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$occurredAt" } },
          unitsSold: { $sum: "$quantity" },
        },
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          date: "$_id",
          unitsSold: 1,
        },
      },
    ];

    return db.collection("stock_movements").aggregate(pipeline).toArray();
  }
}
