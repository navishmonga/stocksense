import { NextRequest, NextResponse } from "next/server";
import { SalesOrderService } from "@/services/salesOrder.service";
import { requireAuth } from "@/lib/auth";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth(req);
    const { id } = await params;
    const fulfilled = await SalesOrderService.fulfill(id, session.email || session.name);
    return NextResponse.json(fulfilled);
  } catch (err: any) {
    if (err instanceof Response) return err;
    if (err.status === 422) {
      return NextResponse.json(
        {
          error: err.message,
          code: err.code || "INSUFFICIENT_STOCK",
          shortItems: err.shortItems || [],
        },
        { status: 422 }
      );
    }
    return NextResponse.json({ error: err.message || "Failed to fulfill sales order", code: "SERVER_ERROR" }, { status: 400 });
  }
}
