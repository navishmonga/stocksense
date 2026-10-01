import { NextRequest, NextResponse } from "next/server";
import { PurchaseOrderService } from "@/services/purchaseOrder.service";
import { requireAuth } from "@/lib/auth";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth(req);
    const { id } = await params;
    const body = await req.json();

    if (!body.lineItems || !Array.isArray(body.lineItems)) {
      return NextResponse.json(
        { error: "Expected lineItems array with received quantities", code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }

    const updated = await PurchaseOrderService.receiveItems(
      id,
      body.lineItems,
      session.email || session.name
    );

    return NextResponse.json(updated);
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to receive purchase order items", code: "SERVER_ERROR" }, { status: 400 });
  }
}
