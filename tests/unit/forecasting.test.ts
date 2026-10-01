import { describe, it, expect } from "vitest";
import { ForecastingEngine } from "../../src/lib/forecasting/engine";
import { BacktestHarness } from "../../src/lib/forecasting/backtest";
import { ReorderCalculator } from "../../src/lib/reorder";
import { DailySalePoint } from "../../src/lib/forecasting/types";
import { ObjectId } from "mongodb";

describe("Forecasting Engine (§10)", () => {
  it("handles low sales history (<14 days) by returning flat estimate and low confidence", () => {
    const history: DailySalePoint[] = [
      { date: "2026-09-20", quantity: 2 },
      { date: "2026-09-21", quantity: 3 },
    ];

    const result = ForecastingEngine.computeForecast({
      history,
      currentStockTotal: 10,
      reorderQuantityDefault: 30,
      horizonDays: 30,
    });

    expect(result.modelConfidence).toBe("low");
    expect(result.dataPointsUsed).toBe(2);
    expect(result.dailyAvgDemand).toBe(1);
    expect(result.predictedDailyDemand.length).toBe(30);
    expect(result.trendSlopePerDay).toBe(0);
  });

  it("handles flat sales data with high confidence", () => {
    // 90 days of constant 5 sales/day
    const history: DailySalePoint[] = [];
    const baseDate = new Date("2026-06-01");
    for (let i = 0; i < 90; i++) {
      const d = new Date(baseDate);
      d.setDate(d.getDate() + i);
      history.push({
        date: d.toISOString().split("T")[0],
        quantity: 5,
      });
    }

    const result = ForecastingEngine.computeForecast({
      history,
      currentStockTotal: 50,
      horizonDays: 30,
    });

    expect(result.modelConfidence).toBe("high");
    expect(result.dailyAvgDemand).toBe(5);
    expect(result.trendSlopePerDay).toBe(0);
    expect(result.predictedDemand30d).toBe(150);
    // Stock = 50, rate = 5/day => stockout in 10 days
    expect(result.daysUntilStockout).toBe(10);
  });

  it("detects upward trend with slope dampening", () => {
    const history: DailySalePoint[] = [];
    const baseDate = new Date("2026-06-01");
    for (let i = 0; i < 90; i++) {
      const d = new Date(baseDate);
      d.setDate(d.getDate() + i);
      // Steadily growing from 2 to 11
      history.push({
        date: d.toISOString().split("T")[0],
        quantity: 2 + i * 0.1,
      });
    }

    const result = ForecastingEngine.computeForecast({
      history,
      currentStockTotal: 100,
      horizonDays: 30,
    });

    expect(result.trendSlopePerDay).toBeGreaterThan(0);
    expect(result.dailyAvgDemand).toBeGreaterThan(5);
  });
});

describe("Reorder Calculator (§11)", () => {
  const dummyProduct: any = {
    _id: new ObjectId(),
    sku: "APP-FLC-001",
    name: "Trailblazer Fleece Jacket",
    category: "apparel",
    costPrice: 28,
    sellPrice: 68,
    supplierLeadTimeDays: 7,
    reorderPoint: 20,
    reorderQuantityDefault: 50,
  };

  it("assigns critical urgency when current stock <= lead-time demand", () => {
    const forecast: any = {
      dailyAvgDemand: 10,
      predictedDemand30d: 300,
      predictedDailyDemand: new Array(30).fill({ expected: 10, lower: 5, upper: 15 }),
      predictedStockoutDate: new Date(Date.now() + 5 * 86400000), // 5 days
      modelConfidence: "high",
    };

    // Lead time is 7 days, daily demand is 10 => lead time demand is 70.
    // Current stock is 30 <= 70 => Critical
    const suggestion = ReorderCalculator.computeSuggestion({
      product: dummyProduct,
      forecast,
      inventoryByWarehouse: [
        { warehouseId: "w1", warehouseCode: "EAST", quantityOnHand: 30, quantityReserved: 0 },
      ],
      settings: { defaultLeadTimeDays: 7, defaultSafetyStockDays: 5 },
    });

    expect(suggestion).not.toBeNull();
    expect(suggestion?.urgency).toBe("critical");
    expect(suggestion?.suggestedQuantity).toBeGreaterThanOrEqual(50);
  });
});

describe("Backtest Harness (§10.6)", () => {
  it("evaluates a synthetic 90-day history with holdout", () => {
    const history: DailySalePoint[] = [];
    const baseDate = new Date("2026-06-01");
    for (let i = 0; i < 90; i++) {
      const d = new Date(baseDate);
      d.setDate(d.getDate() + i);
      history.push({
        date: d.toISOString().split("T")[0],
        quantity: 4 + (i % 3),
      });
    }

    const evalResult = BacktestHarness.evaluateProduct({
      sku: "TEST-SKU",
      name: "Test Item",
      category: "apparel",
      fullHistory: history,
      initialStockAtCutoff: 120,
    });

    expect(evalResult.mape).toBeGreaterThan(0);
    expect(evalResult.mae).toBeGreaterThan(0);
    expect(evalResult.totalActual30d).toBeGreaterThan(0);
    expect(evalResult.totalPredicted30d).toBeGreaterThan(0);
  });
});
