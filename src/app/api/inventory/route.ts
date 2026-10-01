import { NextRequest, NextResponse } from "next/server";
import { InventoryService } from "@/services/inventory.service";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const { searchParams } = new URL(req.url);
    const warehouseId = searchParams.get("warehouseId") || undefined;
    const lowStockOnly = searchParams.get("lowStockOnly") === "true";
    const q = searchParams.get("q") || undefined;

    const inventory = await InventoryService.getInventoryList({ warehouseId, lowStockOnly, q });
    return NextResponse.json(inventory);
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to fetch inventory", code: "SERVER_ERROR" }, { status: 500 });
  }
}
