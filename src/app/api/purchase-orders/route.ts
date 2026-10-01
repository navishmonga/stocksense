import { NextRequest, NextResponse } from "next/server";
import { PurchaseOrderService } from "@/services/purchaseOrder.service";
import { requireAuth, requireAdmin } from "@/lib/auth";
import { purchaseOrderSchema } from "@/lib/zod-schemas";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || undefined;
    const warehouseId = searchParams.get("warehouseId") || undefined;
    const q = searchParams.get("q") || undefined;
    const page = searchParams.get("page") ? parseInt(searchParams.get("page")!) : 1;
    const pageSize = searchParams.get("pageSize") ? parseInt(searchParams.get("pageSize")!) : 20;

    const result = await PurchaseOrderService.list({ status, warehouseId, q, page, pageSize });
    return NextResponse.json(result);
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to list purchase orders", code: "SERVER_ERROR" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAdmin(req);
    const body = await req.json();
    const parsed = purchaseOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format(), code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }

    const created = await PurchaseOrderService.create({
      ...parsed.data,
      createdBy: session.email || session.name,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to create purchase order", code: "SERVER_ERROR" }, { status: 400 });
  }
}
