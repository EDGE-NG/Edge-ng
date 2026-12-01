import { NextResponse } from "next/server";
import { getUser, tooManyAttempts } from "@/lib/auth";
import { db, json } from "@/lib/db";
import { authClient } from "@/lib/supabase";
import { generateBackupCodes, hashBackupCode } from "@/lib/totp";

/**
 * POST /api/auth/mfa/verify
 * Verifies the TOTP enrollment code via Supabase MFA (challenge + verify)
 * and generates 8 single-use HMAC-hashed backup codes shown once (Task M2, Figma 3 & 4).
 */
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    factorId?: string;
    code?: string;
  };

  const factorId = String(body.factorId ?? "").trim();
  const code = String(body.code ?? "").trim();

  if (!factorId) {
    return NextResponse.json({ error: "Setup session expired. Please reload and try again." }, { status: 400 });
  }
  if (!/^\d{6}$/.test(code)) {
    return NextResponse.json({ error: "Please enter a valid 6-digit code." }, { status: 400 });
  }

  if (await tooManyAttempts(`mfa-verify:${user.id}`, 8, 10 * 60_000)) {
    return NextResponse.json(
      { error: "Too many failed attempts. Please wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": "600" } }
    );
  }

  try {
    const supabase = await authClient();
    const challenge = await supabase.auth.mfa.challenge({ factorId });
    if (challenge.error || !challenge.data) {
      return NextResponse.json(
        { error: "Could not verify code. Please try again." },
        { status: 400 }
      );
    }

    const verifyRes = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.data.id,
      code,
    });

    if (verifyRes.error) {
      return NextResponse.json(
        { error: "Invalid code. Check your authenticator app and try again." },
        { status: 400 }
      );
    }

    // Generate 8 single-use backup codes in XXXX-XXXX format (Figma Screen 4)
    const backupCodes = generateBackupCodes(8);

    const profile = await db.one<{ settings: unknown }>(
      "SELECT settings FROM profiles WHERE user_id = ?",
      user.id
    );
    const currentSettings = json(profile?.settings, {}) as Record<string, unknown>;

    currentSettings.two_step = {
      backupCodes: backupCodes.map((c) => ({
        hash: hashBackupCode(c),
        used: false,
      })),
      acknowledged: false,
    };

    await db.run(
      "UPDATE profiles SET settings = ? WHERE user_id = ?",
      currentSettings,
      user.id
    );

    return NextResponse.json({
      ok: true,
      backupCodes,
    });
  } catch (err) {
    console.error("[mfa-verify] unexpected error:", err);
    return NextResponse.json(
      { error: "Could not verify code. Please try again later." },
      { status: 500 }
    );
  }
}
