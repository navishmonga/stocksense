import { NextRequest, NextResponse } from "next/server";
import { AnalyticsService } from "@/services/analytics.service";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const { searchParams } = new URL(req.url);
    const limit = searchParams.get("limit") ? parseInt(searchParams.get("limit")!) : 8;
    const stockoutRisk = await AnalyticsService.getStockoutRisk(limit);
    return NextResponse.json(stockoutRisk);
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to fetch stockout risk data", code: "SERVER_ERROR" }, { status: 500 });
  }
}
