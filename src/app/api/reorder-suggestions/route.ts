import { NextRequest, NextResponse } from "next/server";
import { ForecastService } from "@/services/forecast.service";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const { searchParams } = new URL(req.url);
    const urgency = searchParams.get("urgency") || undefined;

    const suggestions = await ForecastService.getReorderSuggestions(urgency);
    return NextResponse.json(suggestions);
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to fetch reorder suggestions", code: "SERVER_ERROR" }, { status: 500 });
  }
}
