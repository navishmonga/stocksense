import { NextRequest, NextResponse } from "next/server";
import { ForecastService } from "@/services/forecast.service";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest, { params }: { params: Promise<{ productId: string }> }) {
  try {
    await requireAuth(req);
    const { productId } = await params;
    const forecast = await ForecastService.getByProductId(productId);
    if (!forecast) {
      return NextResponse.json({ error: "Forecast not found for this product", code: "NOT_FOUND" }, { status: 404 });
    }
    return NextResponse.json({
      ...forecast,
      _id: forecast._id.toString(),
      productId: forecast.productId.toString(),
    });
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to fetch forecast", code: "SERVER_ERROR" }, { status: 500 });
  }
}
