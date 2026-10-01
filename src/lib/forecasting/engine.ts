import { DailySalePoint, DailyForecastPoint, ForecastResult } from "./types";
import { addDays, format, parseISO, getDay } from "date-fns";

export interface ComputeForecastOptions {
  history: DailySalePoint[]; // Sorted chronologically, missing days filled with 0
  currentStockTotal: number;
  reorderQuantityDefault?: number;
  horizonDays?: number; // default 30
  startDate?: Date; // forecast start date (defaults to tomorrow)
}

/**
 * Maps JS getDay() (0=Sun, 1=Mon, ..., 6=Sat) to Monday-indexed (0=Mon, ..., 6=Sun)
 */
export function getMondayIndexedDay(date: Date): number {
  const day = getDay(date);
  return day === 0 ? 6 : day - 1;
}

export class ForecastingEngine {
  /**
   * Computes transparent statistical demand forecast per §10:
   * Level (28d moving avg) + Dampened linear trend + Weekly seasonality multipliers + 80% confidence interval
   */
  static computeForecast(options: ComputeForecastOptions): ForecastResult {
    const {
      history,
      currentStockTotal,
      reorderQuantityDefault = 30,
      horizonDays = 30,
      startDate = new Date(),
    } = options;

    const dataPointsUsed = history.length;

    // Edge case: low data (<14 days) per §10.3
    if (dataPointsUsed < 14) {
      const dailyEstimate = Math.max(0.1, Number((reorderQuantityDefault / 30).toFixed(2)));
      const predictedDailyDemand: DailyForecastPoint[] = [];

      let runningStock = currentStockTotal;
      let predictedStockoutDate: Date | null = null;
      let daysUntilStockout: number | null = null;

      for (let t = 1; t <= horizonDays; t++) {
        const d = addDays(startDate, t);
        const dateStr = format(d, "yyyy-MM-dd");
        predictedDailyDemand.push({
          date: dateStr,
          expected: dailyEstimate,
          lower: Math.max(0, Number((dailyEstimate * 0.5).toFixed(2))),
          upper: Number((dailyEstimate * 1.5).toFixed(2)),
        });

        if (predictedStockoutDate === null) {
          runningStock -= dailyEstimate;
          if (runningStock <= 0) {
            predictedStockoutDate = d;
            daysUntilStockout = t;
          }
        }
      }

      return {
        dailyAvgDemand: dailyEstimate,
        weeklySeasonalityIndex: [1, 1, 1, 1, 1, 1, 1],
        trendSlopePerDay: 0,
        predictedDemand30d: Number((dailyEstimate * 30).toFixed(2)),
        predictedDailyDemand,
        predictedStockoutDate,
        daysUntilStockout,
        modelConfidence: "low",
        dataPointsUsed,
      };
    }

    const y = history.map((h) => h.quantity);
    const n = y.length;

    // 1. Baseline Level: average daily demand over the last 28 days
    const last28 = y.slice(-Math.min(28, n));
    const level = last28.reduce((sum, v) => sum + v, 0) / last28.length;

    // 2. Trend: linear regression slope dampened by 0.5
    // x = 0 .. n-1
    const xMean = (n - 1) / 2;
    const yMean = y.reduce((sum, v) => sum + v, 0) / n;

    let numerator = 0;
    let denominator = 0;
    for (let i = 0; i < n; i++) {
      const xDiff = i - xMean;
      numerator += xDiff * (y[i] - yMean);
      denominator += xDiff * xDiff;
    }

    const rawSlope = denominator !== 0 ? numerator / denominator : 0;
    const trendSlopePerDay = Number((rawSlope * 0.5).toFixed(4));

    // 3. Weekly Seasonality: Mon..Sun multipliers
    // Only apply if at least 28 days of history and non-zero mean
    const weeklySeasonalityIndex = [1, 1, 1, 1, 1, 1, 1];
    if (n >= 28 && yMean > 0) {
      const daySums = new Array(7).fill(0);
      const dayCounts = new Array(7).fill(0);

      for (let i = 0; i < n; i++) {
        const pointDate = parseISO(history[i].date);
        const dayIdx = getMondayIndexedDay(pointDate);
        daySums[dayIdx] += y[i];
        dayCounts[dayIdx]++;
      }

      for (let d = 0; d < 7; d++) {
        if (dayCounts[d] > 0) {
          const dayAvg = daySums[d] / dayCounts[d];
          const factor = dayAvg / yMean;
          // Clipped to [0.4, 2.5] per §10.2
          weeklySeasonalityIndex[d] = Number(Math.min(2.5, Math.max(0.4, factor)).toFixed(3));
        }
      }
    }

    // 4. Standard deviation for ~80% confidence interval (z=1.28)
    const variance = y.reduce((sum, val) => sum + Math.pow(val - yMean, 2), 0) / n;
    const stdDev = Math.sqrt(variance);

    // 5. Daily forecast 1..30 days ahead & stockout calculation
    const predictedDailyDemand: DailyForecastPoint[] = [];
    let predictedDemand30d = 0;
    let runningStock = currentStockTotal;
    let predictedStockoutDate: Date | null = null;
    let daysUntilStockout: number | null = null;

    // Up to 90 days forward walk for stockout detection per §10.2
    const maxWalkDays = 90;

    for (let t = 1; t <= maxWalkDays; t++) {
      const forecastDate = addDays(startDate, t);
      const dayIdx = getMondayIndexedDay(forecastDate);
      const seasonFactor = weeklySeasonalityIndex[dayIdx] ?? 1.0;

      // Base with slope
      const baseEstimate = Math.max(0, level + trendSlopePerDay * t);
      const expected = Number(Math.max(0, baseEstimate * seasonFactor).toFixed(2));
      const lower = Number(Math.max(0, expected - 1.28 * stdDev).toFixed(2));
      const upper = Number((expected + 1.28 * stdDev).toFixed(2));

      if (t <= horizonDays) {
        predictedDailyDemand.push({
          date: format(forecastDate, "yyyy-MM-dd"),
          expected,
          lower,
          upper,
        });
        predictedDemand30d += expected;
      }

      // Check stockout
      if (predictedStockoutDate === null) {
        runningStock -= expected;
        if (runningStock <= 0) {
          predictedStockoutDate = forecastDate;
          daysUntilStockout = t;
        }
      }
    }

    // 6. Model confidence rule per §10.5
    let modelConfidence: "high" | "medium" | "low" = "medium";
    if (level === 0 || dataPointsUsed < 14) {
      modelConfidence = "low";
    } else if (dataPointsUsed >= 90 && stdDev / level < 0.75) {
      modelConfidence = "high";
    }

    return {
      dailyAvgDemand: Number(level.toFixed(2)),
      weeklySeasonalityIndex,
      trendSlopePerDay,
      predictedDemand30d: Number(predictedDemand30d.toFixed(2)),
      predictedDailyDemand,
      predictedStockoutDate,
      daysUntilStockout,
      modelConfidence,
      dataPointsUsed,
    };
  }
}
