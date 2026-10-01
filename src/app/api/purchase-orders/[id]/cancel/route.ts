import { NextRequest, NextResponse } from "next/server";
import { PurchaseOrderService } from "@/services/purchaseOrder.service";
import { requireAdmin } from "@/lib/auth";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(req);
    const { id } = await params;
    const res = await PurchaseOrderService.cancel(id);
    return NextResponse.json(res);
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to cancel purchase order", code: "SERVER_ERROR" }, { status: 400 });
  }
}
