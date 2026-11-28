import { NextResponse } from "next/server";
import { checkPasswordBreached } from "@/lib/password-breach";
import { tooManyAttempts } from "@/lib/auth";

/**
 * POST /api/auth/password-breach
 * Checks whether a candidate password appears in known data breaches (Task M4, Figma 1b).
 * Uses k-Anonymity so the raw password never leaves the server.
 */
export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (await tooManyAttempts(`breach-ip:${ip}`, 60, 15 * 60_000)) {
    return NextResponse.json({ breached: false }, { status: 429 });
  }

  const body = (await req.json().catch(() => ({}))) as { password?: string };
  const password = typeof body.password === "string" ? body.password : "";

  if (password.length < 8) {
    return NextResponse.json({ breached: false });
  }

  const breached = await checkPasswordBreached(password);
  return NextResponse.json({ breached });
}
