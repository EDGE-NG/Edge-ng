import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { db, json } from "@/lib/db";
import { authClient } from "@/lib/supabase";
import type { StoredBackupCode } from "@/lib/totp";

/**
 * GET /api/auth/mfa/status
 * Returns authenticator status from Supabase MFA factors and remaining backup code counts (Task M8, Figma 77).
 */
export async function GET() {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  let authenticatorOn = false;
  try {
    const supabase = await authClient();
    const { data } = await supabase.auth.mfa.listFactors();
    authenticatorOn = Boolean(data?.totp?.some((f) => f.status === "verified"));
  } catch {
    authenticatorOn = false;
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

  const codes = Array.isArray(settings.two_step?.backupCodes) ? settings.two_step.backupCodes : [];
  const totalCodes = codes.length;
  const remainingCodes = codes.filter((c) => !c.used).length;

  return NextResponse.json({
    authenticatorOn,
    totalCodes,
    remainingCodes,
  });
}
