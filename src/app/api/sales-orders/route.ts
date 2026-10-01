import { NextRequest, NextResponse } from "next/server";
import { SalesOrderService } from "@/services/salesOrder.service";
import { requireAuth } from "@/lib/auth";
import { salesOrderSchema } from "@/lib/zod-schemas";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || undefined;
    const warehouseId = searchParams.get("warehouseId") || undefined;
    const q = searchParams.get("q") || undefined;
    const page = searchParams.get("page") ? parseInt(searchParams.get("page")!) : 1;
    const pageSize = searchParams.get("pageSize") ? parseInt(searchParams.get("pageSize")!) : 20;

    const result = await SalesOrderService.list({ status, warehouseId, q, page, pageSize });
    return NextResponse.json(result);
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to list sales orders", code: "SERVER_ERROR" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(req);
    const body = await req.json();
    const parsed = salesOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format(), code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }

    const created = await SalesOrderService.create({
      ...parsed.data,
      createdBy: session.email || session.name,
    });
    return NextResponse.json(created, { status: 201 });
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
    return NextResponse.json({ error: err.message || "Failed to create sales order", code: "SERVER_ERROR" }, { status: 400 });
  }
}
