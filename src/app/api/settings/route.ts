import { NextRequest, NextResponse } from "next/server";
import { SettingsService } from "@/services/settings.service";
import { requireAuth, requireAdmin } from "@/lib/auth";
import { settingsSchema } from "@/lib/zod-schemas";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const settings = await SettingsService.getSettings();
    return NextResponse.json(settings);
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to fetch settings", code: "SERVER_ERROR" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    await requireAdmin(req);
    const body = await req.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format(), code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }

    const updated = await SettingsService.updateSettings(parsed.data);
    return NextResponse.json(updated);
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: err.message || "Failed to update settings", code: "SERVER_ERROR" }, { status: 500 });
  }
}
