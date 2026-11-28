import { NextRequest, NextResponse } from "next/server";
import { AnalyticsService } from "@/services/analytics.service";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const { searchParams } = new URL(req.url);
    const days = searchParams.get("days") ? parseInt(searchParams.get("days")!) : 30;
    const month = searchParams.get("month") || undefined;
    const timeline = await AnalyticsService.getSalesTimeline(days, month);
    return NextResponse.json(timeline);
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to fetch sales timeline", code: "SERVER_ERROR" }, { status: 500 });
  }
}
