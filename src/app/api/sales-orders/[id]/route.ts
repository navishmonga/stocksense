import { NextRequest, NextResponse } from "next/server";
import { SalesOrderService } from "@/services/salesOrder.service";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAuth(req);
    const { id } = await params;
    const so = await SalesOrderService.getById(id);
    if (!so) {
      return NextResponse.json({ error: "Sales order not found", code: "NOT_FOUND" }, { status: 404 });
    }
    return NextResponse.json(so);
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to fetch sales order", code: "SERVER_ERROR" }, { status: 500 });
  }
}
