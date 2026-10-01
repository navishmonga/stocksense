import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { verifyPassword, setAuthCookie } from "@/lib/auth";
import { loginSchema } from "@/lib/zod-schemas";
import { UserDoc } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid credentials format", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    const { email, password } = parsed.data;
    const db = await getDb();
    const user = await db.collection<UserDoc>("users").findOne({ email: email.toLowerCase().trim() });

    if (!user) {
      return NextResponse.json({ error: "Invalid email or password", code: "INVALID_CREDENTIALS" }, { status: 401 });
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json({ error: "Invalid email or password", code: "INVALID_CREDENTIALS" }, { status: 401 });
    }

    const payload = {
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
    };

    await setAuthCookie(payload);

    return NextResponse.json({
      user: payload,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Login failed", code: "SERVER_ERROR" }, { status: 500 });
  }
}
