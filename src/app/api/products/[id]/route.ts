import { NextRequest, NextResponse } from "next/server";
import { ProductService } from "@/services/product.service";
import { requireAuth, requireAdmin } from "@/lib/auth";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAuth(req);
    const { id } = await params;
    const productData = await ProductService.getProductById(id);
    if (!productData) {
      return NextResponse.json({ error: "Product not found", code: "NOT_FOUND" }, { status: 404 });
    }
    return NextResponse.json(productData);
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to fetch product", code: "SERVER_ERROR" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(req);
    const { id } = await params;
    const body = await req.json();
    const updated = await ProductService.updateProduct(id, body);
    return NextResponse.json(updated);
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to update product", code: "SERVER_ERROR" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(req);
    const { id } = await params;
    await ProductService.archiveProduct(id);
    return NextResponse.json({ success: true, message: "Product archived successfully" });
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to delete product", code: "SERVER_ERROR" }, { status: 400 });
  }
}
