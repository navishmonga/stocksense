import { ModelConfidence } from "@/types";

export interface DailySalePoint {
  date: string; // YYYY-MM-DD
  quantity: number;
}

export interface DailyForecastPoint {
  date: string; // YYYY-MM-DD
  expected: number;
  lower: number;
  upper: number;
}

export interface ForecastResult {
  dailyAvgDemand: number;
  weeklySeasonalityIndex: number[];
  trendSlopePerDay: number;
  predictedDemand30d: number;
  predictedDailyDemand: DailyForecastPoint[];
  predictedStockoutDate: Date | null;
  daysUntilStockout: number | null;
  modelConfidence: ModelConfidence;
  dataPointsUsed: number;
}
