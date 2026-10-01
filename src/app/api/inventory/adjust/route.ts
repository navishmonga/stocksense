import { NextRequest, NextResponse } from "next/server";
import { InventoryService } from "@/services/inventory.service";
import { requireAuth } from "@/lib/auth";
import { inventoryAdjustSchema } from "@/lib/zod-schemas";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(req);
    const body = await req.json();
    const parsed = inventoryAdjustSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format(), code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }

    const { productId, warehouseId, quantityDelta, reason } = parsed.data;
    const direction = quantityDelta > 0 ? "in" : "out";
    const quantity = Math.abs(quantityDelta);

    const result = await InventoryService.applyMovement({
      productId,
      warehouseId,
      type: "manual_adjustment",
      direction,
      quantity,
      reason,
      createdBy: session.email || session.name,
      occurredAt: new Date(),
    });

    return NextResponse.json({
      success: true,
      movementId: result.movementId.toString(),
      newQuantityOnHand: result.newQuantityOnHand,
    });
  } catch (err: any) {
    if (err instanceof Response) return err;
    if (err.message && err.message.includes("Insufficient stock")) {
      return NextResponse.json({ error: err.message, code: "INSUFFICIENT_STOCK" }, { status: 422 });
    }
    return NextResponse.json({ error: err.message || "Failed to adjust stock", code: "SERVER_ERROR" }, { status: 500 });
  }
}
