import { NextRequest, NextResponse } from "next/server";
import { ProductService } from "@/services/product.service";
import { requireAuth, requireAdmin } from "@/lib/auth";
import { productSchema } from "@/lib/zod-schemas";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q") || undefined;
    const category = searchParams.get("category") || undefined;
    const status = searchParams.get("status") || undefined;
    const sort = searchParams.get("sort") || undefined;
    const page = searchParams.get("page") ? parseInt(searchParams.get("page")!) : 1;
    const pageSize = searchParams.get("pageSize") ? parseInt(searchParams.get("pageSize")!) : 20;

    const result = await ProductService.listProducts({ q, category, status, sort, page, pageSize });
    return NextResponse.json(result);
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to list products", code: "SERVER_ERROR" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin(req);
    const body = await req.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format(), code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }

    const created = await ProductService.createProduct(parsed.data);
    return NextResponse.json(created, { status: 201 });
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to create product", code: "SERVER_ERROR" }, { status: 400 });
  }
}
