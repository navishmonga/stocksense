import { NextRequest, NextResponse } from "next/server";
import { ForecastService } from "@/services/forecast.service";
import { requireAdmin } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    await requireAdmin(req);
    let productIds: string[] | undefined;
    try {
      const body = await req.json();
      if (body && Array.isArray(body.productIds)) {
        productIds = body.productIds;
      }
    } catch {
      // Body is optional
    }

    const result = await ForecastService.recompute(productIds);
    return NextResponse.json(result);
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Forecast recompute failed", code: "SERVER_ERROR" }, { status: 500 });
  }
}
