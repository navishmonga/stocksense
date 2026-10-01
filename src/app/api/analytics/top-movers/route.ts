import { NextRequest, NextResponse } from "next/server";
import { AnalyticsService } from "@/services/analytics.service";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const { searchParams } = new URL(req.url);
    const days = searchParams.get("days") ? parseInt(searchParams.get("days")!) : 30;
    const topMovers = await AnalyticsService.getTopMovers(days);
    return NextResponse.json(topMovers);
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to fetch top movers", code: "SERVER_ERROR" }, { status: 500 });
  }
}
