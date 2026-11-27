import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { db, json } from "@/lib/db";
import { authClient } from "@/lib/supabase";
import { generateBackupCodes, hashBackupCode, type StoredBackupCode } from "@/lib/totp";
import { hasFreshTotpAal2 } from "@/lib/two-step";

/**
 * GET /api/auth/mfa/backup-codes
 * Returns only the count of remaining and total backup codes (never generates or reveals codes on GET).
 */
export async function GET() {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const profile = await db.one<{ settings: unknown }>(
    "SELECT settings FROM profiles WHERE user_id = ?",
    user.id
  );
  const settings = json(profile?.settings, {}) as {
    two_step?: {
      backupCodes?: StoredBackupCode[];
    };
  };

  const existing = Array.isArray(settings.two_step?.backupCodes) ? settings.two_step.backupCodes : [];
  const remaining = existing.filter((c) => !c.used).length;

  return NextResponse.json({
    total: existing.length,
    remaining,
    freshlyGenerated: false,
    codes: [],
  });
}

/**
 * POST /api/auth/mfa/backup-codes
 * Requires aal2 (fresh authenticator code). Generates 8 single-use HMAC-hashed backup codes
 * and returns the plaintext codes once (Task M8, Figma 84 & 85).
 */
export async function POST() {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const supabase = await authClient();
  if (!(await hasFreshTotpAal2(supabase))) {
    return NextResponse.json(
      { error: "Verify a fresh 6-digit code from your authenticator app first.", requiresAal2: true },
      { status: 403 }
    );
  }

  const profile = await db.one<{ settings: unknown }>(
    "SELECT settings FROM profiles WHERE user_id = ?",
    user.id
  );
  const settings = json(profile?.settings, {}) as Record<string, unknown>;
  const prevTwoStep = (settings.two_step && typeof settings.two_step === "object"
    ? settings.two_step
    : {}) as Record<string, unknown>;

  const fresh = generateBackupCodes(8);
  const stored: StoredBackupCode[] = fresh.map((code) => ({
    hash: hashBackupCode(code),
    used: false,
  }));

  settings.two_step = {
    ...prevTwoStep,
    backupCodes: stored,
  };

  await db.run("UPDATE profiles SET settings = ? WHERE user_id = ?", settings, user.id);

  return NextResponse.json({
    ok: true,
    total: 8,
    remaining: 8,
    freshlyGenerated: true,
    codes: fresh.map((c) => ({ code: c, used: false })),
  });
}
