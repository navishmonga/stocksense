import { NextRequest, NextResponse } from "next/server";
import { PurchaseOrderService } from "@/services/purchaseOrder.service";
import { requireAuth, requireAdmin } from "@/lib/auth";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAuth(req);
    const { id } = await params;
    const po = await PurchaseOrderService.getById(id);
    if (!po) {
      return NextResponse.json({ error: "Purchase order not found", code: "NOT_FOUND" }, { status: 404 });
    }
    return NextResponse.json(po);
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to fetch purchase order", code: "SERVER_ERROR" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(req);
    const { id } = await params;
    const body = await req.json();
    if (body.status) {
      const updated = await PurchaseOrderService.updateStatus(id, body.status);
      return NextResponse.json(updated);
    }
    return NextResponse.json({ error: "No valid update operation provided", code: "BAD_REQUEST" }, { status: 400 });
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to update purchase order", code: "SERVER_ERROR" }, { status: 400 });
  }
}
