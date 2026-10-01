import { NextRequest, NextResponse } from "next/server";
import { SalesOrderService } from "@/services/salesOrder.service";
import { requireAuth } from "@/lib/auth";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAuth(req);
    const { id } = await params;
    const res = await SalesOrderService.ship(id);
    return NextResponse.json(res);
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to mark order as shipped", code: "SERVER_ERROR" }, { status: 400 });
  }
}
