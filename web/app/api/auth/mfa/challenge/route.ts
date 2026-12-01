import { NextResponse } from "next/server";
import { clearAttempts, getUser, tooManyAttempts } from "@/lib/auth";
import { db, json } from "@/lib/db";
import { authClient, adminClient } from "@/lib/supabase";
import { consumeBackupCode } from "@/lib/totp";
import { getMfaStatus } from "@/lib/two-step";

/**
 * POST /api/auth/mfa/challenge
 * Verifies a 6-digit authenticator code via Supabase MFA (to reach aal2)
 * or consumes a single-use HMAC-hashed backup code (Task M3, Figma 11).
 */
export async function POST(req: Request) {
  const user = await getUser({ allowPendingMfa: true });
  if (!user) {
    return NextResponse.json({ error: "Your session expired. Please sign in again." }, { status: 401 });
  }

  if (await tooManyAttempts(`mfa-challenge:${user.id}`, 10, 15 * 60_000)) {
    return NextResponse.json(
      { error: "Too many failed attempts. Please wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": "900" } }
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    code?: string;
    mode?: "totp" | "backup";
  };

  const rawCode = String(body.code ?? "").trim();
  const mode = body.mode === "backup" ? "backup" : "totp";

  const supabase = await authClient();
  const { requiresChallenge, factorId, twoStep } = await getMfaStatus(user.id, supabase);

  if (!requiresChallenge) {
    return NextResponse.json({ ok: true, destination: "/checklist" });
  }

  if (mode === "backup") {
    const cleanBackup = rawCode.replace(/[^a-zA-Z0-9]/g, "");
    if (cleanBackup.length !== 8) {
      return NextResponse.json({ error: "Enter one of your 8-character backup codes." }, { status: 400 });
    }

    const result = consumeBackupCode(twoStep.backupCodes ?? [], rawCode);
    if (!result.matched) {
      return NextResponse.json(
        { error: "That backup code is invalid or has already been used." },
        { status: 400 }
      );
    }

    const profile = await db.one<{ settings: unknown }>(
      "SELECT settings FROM profiles WHERE user_id = ?",
      user.id
    );
    const currentSettings = json(profile?.settings, {}) as Record<string, unknown>;
    currentSettings.two_step = {
      ...twoStep,
      backupCodes: result.updatedCodes,
    };
    await db.run("UPDATE profiles SET settings = ? WHERE user_id = ?", currentSettings, user.id);

    // Unenroll the lost TOTP factor so the session is no longer blocked at aal1 -> aal2,
    // and send the trader to set up a new authenticator.
    if (factorId) {
      const admin = adminClient();
      const { error: delErr } = await admin.auth.admin.mfa.deleteFactor({
        id: factorId,
        userId: user.id,
      });
      if (delErr) {
        console.error("[mfa-challenge] deleteFactor after backup code failed:", delErr);
      } else {
        await supabase.auth.refreshSession().catch(() => {});
      }
    }

    await clearAttempts(`mfa-challenge:${user.id}`).catch(() => {});
    return NextResponse.json({
      ok: true,
      destination: "/two-step?notice=backup_used",
    });
  }

  const cleanCode = rawCode.replace(/\D/g, "");
  if (!/^\d{6}$/.test(cleanCode)) {
    return NextResponse.json(
      { error: "Please enter the 6-digit code from your authenticator app." },
      { status: 400 }
    );
  }

  if (!factorId) {
    return NextResponse.json(
      { error: "No authenticator factor is configured for this account." },
      { status: 400 }
    );
  }

  const challenge = await supabase.auth.mfa.challenge({ factorId });
  if (challenge.error || !challenge.data) {
    return NextResponse.json(
      { error: "Could not verify code. Please try again." },
      { status: 400 }
    );
  }

  const res = await supabase.auth.mfa.verify({
    factorId,
    challengeId: challenge.data.id,
    code: cleanCode,
  });

  if (res.error) {
    return NextResponse.json(
      { error: "That code is incorrect or has expired. Check your authenticator app and try again." },
      { status: 400 }
    );
  }

  await clearAttempts(`mfa-challenge:${user.id}`).catch(() => {});

  return NextResponse.json({
    ok: true,
    destination: "/checklist",
  });
}
