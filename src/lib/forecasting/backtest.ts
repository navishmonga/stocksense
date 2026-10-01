import { DailySalePoint } from "./types";
import { ForecastingEngine } from "./engine";
import { parseISO, differenceInDays } from "date-fns";

export interface BacktestResult {
  sku: string;
  name: string;
  category: string;
  mape: number; // Percentage, e.g., 18.5%
  mae: number;  // In units
  totalActual30d: number;
  totalPredicted30d: number;
  actualStockoutDay?: number | null;
  predictedStockoutDay?: number | null;
  stockoutWithin3Days?: boolean | null;
  historicalDays: number;
  modelConfidence: "high" | "medium" | "low";
}

export class BacktestHarness {
  /**
   * Runs an honest backtest holding out the last 30 days of sales history.
   */
  static evaluateProduct(params: {
    sku: string;
    name: string;
    category: string;
    fullHistory: DailySalePoint[];
    initialStockAtCutoff?: number;
  }): BacktestResult {
    const { sku, name, category, fullHistory, initialStockAtCutoff = 100 } = params;

    if (fullHistory.length < 44) {
      // Need at least 14 days training + 30 days holdout
      return {
        sku,
        name,
        category,
        mape: 0,
        mae: 0,
        totalActual30d: 0,
        totalPredicted30d: 0,
        historicalDays: fullHistory.length,
        modelConfidence: "low",
      };
    }

    // Split history: training set = all up to last 30 days; holdout set = last 30 days
    const trainSet = fullHistory.slice(0, fullHistory.length - 30);
    const testSet = fullHistory.slice(fullHistory.length - 30);

    const cutoffDate = parseISO(trainSet[trainSet.length - 1].date);

    const forecast = ForecastingEngine.computeForecast({
      history: trainSet,
      currentStockTotal: initialStockAtCutoff,
      startDate: cutoffDate,
      horizonDays: 30,
    });

    let sumAbsoluteError = 0;
    let sumPercentageError = 0;
    let totalActual30d = 0;
    let totalPredicted30d = 0;

    let runningActualStock = initialStockAtCutoff;
    let actualStockoutDay: number | null = null;

    for (let i = 0; i < testSet.length; i++) {
      const actual = testSet[i].quantity;
      const predicted = forecast.predictedDailyDemand[i]?.expected ?? 0;

      totalActual30d += actual;
      totalPredicted30d += predicted;

      const absError = Math.abs(actual - predicted);
      sumAbsoluteError += absError;

      // Floor of 1.0 to avoid divide-by-zero on low/zero-sale days
      const divisor = Math.max(1, actual);
      sumPercentageError += absError / divisor;

      // Track actual stockout
      if (actualStockoutDay === null) {
        runningActualStock -= actual;
        if (runningActualStock <= 0) {
          actualStockoutDay = i + 1;
        }
      }
    }

    const mae = Number((sumAbsoluteError / testSet.length).toFixed(2));
    const mape = Number(((sumPercentageError / testSet.length) * 100).toFixed(1));

    let stockoutWithin3Days: boolean | null = null;
    if (actualStockoutDay !== null && forecast.daysUntilStockout !== null) {
      stockoutWithin3Days = Math.abs(actualStockoutDay - forecast.daysUntilStockout) <= 3;
    }

    return {
      sku,
      name,
      category,
      mape,
      mae,
      totalActual30d,
      totalPredicted30d: Number(totalPredicted30d.toFixed(1)),
      actualStockoutDay,
      predictedStockoutDay: forecast.daysUntilStockout,
      stockoutWithin3Days,
      historicalDays: trainSet.length,
      modelConfidence: forecast.modelConfidence,
    };
  }
}
