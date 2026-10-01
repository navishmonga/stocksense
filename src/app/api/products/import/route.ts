import { NextRequest, NextResponse } from "next/server";
import { ProductService } from "@/services/product.service";
import { requireAdmin } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    await requireAdmin(req);
    const { searchParams } = new URL(req.url);
    const dryRun = searchParams.get("dryRun") === "true";

    const csvText = await req.text();
    if (!csvText || csvText.trim().length === 0) {
      return NextResponse.json({ error: "CSV content is empty", code: "EMPTY_BODY" }, { status: 400 });
    }

    const result = await ProductService.importCsv(csvText, dryRun);
    return NextResponse.json(result);
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "CSV import failed", code: "SERVER_ERROR" }, { status: 500 });
  }
}
