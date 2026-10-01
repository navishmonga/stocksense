import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { WarehouseDoc } from "@/types";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const db = await getDb();
    const warehouses = await db.collection<WarehouseDoc>("warehouses").find({}).toArray();
    return NextResponse.json(
      warehouses.map((w) => ({
        ...w,
        _id: w._id.toString(),
      }))
    );
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to fetch warehouses", code: "SERVER_ERROR" }, { status: 500 });
  }
}
