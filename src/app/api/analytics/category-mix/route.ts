import { NextRequest, NextResponse } from "next/server";
import { AnalyticsService } from "@/services/analytics.service";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const categoryMix = await AnalyticsService.getCategoryMix();
    return NextResponse.json(categoryMix);
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to fetch category mix", code: "SERVER_ERROR" }, { status: 500 });
  }
}
