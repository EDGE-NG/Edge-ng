import type { SupabaseClient } from "@supabase/supabase-js";
import { db, json } from "./db";
import type { StoredBackupCode } from "./totp";

export interface TwoStepSettings {
  backupCodes?: StoredBackupCode[];
  acknowledged?: boolean;
  acknowledgedAt?: string;
}

/**
 * Reads Supabase MFA assurance level and verified TOTP factor, plus stored backup codes.
 */
export async function getMfaStatus(
  userId: string,
  supabase: SupabaseClient
): Promise<{
  requiresChallenge: boolean;
  factorId: string | null;
  currentLevel: string | null;
  nextLevel: string | null;
  twoStep: TwoStepSettings;
}> {
  const [{ data: aal }, { data: factors }, profile] = await Promise.all([
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    supabase.auth.mfa.listFactors(),
    db.one<{ settings: unknown }>("SELECT settings FROM profiles WHERE user_id = ?", userId),
  ]);

  const verifiedTotp = factors?.totp?.find((f) => f.status === "verified") ?? null;
  const settings = json(profile?.settings, {}) as { two_step?: TwoStepSettings };
  const currentLevel = aal?.currentLevel ?? null;
  const nextLevel = aal?.nextLevel ?? null;
  const requiresChallenge = nextLevel === "aal2" && currentLevel === "aal1";

  return {
    requiresChallenge,
    factorId: verifiedTotp?.id ?? null,
    currentLevel,
    nextLevel,
    twoStep: settings.two_step ?? {},
  };
}

const FRESH_TOTP_WINDOW_SECONDS = 5 * 60;

/**
 * Returns true only when the session is at aal2 AND a TOTP code was verified
 * within the last 5 minutes. Prevents a stale signed-in session from changing
 * the authenticator or regenerating backup codes without a fresh code.
 */
export async function hasFreshTotpAal2(supabase: SupabaseClient): Promise<boolean> {
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const totpAt = Math.max(
    0,
    ...(aal?.currentAuthenticationMethods ?? [])
      .filter((m): m is { method: string; timestamp: number } => typeof m === "object" && m !== null && m.method === "totp")
      .map((m) => m.timestamp)
  );
  return aal?.currentLevel === "aal2" && Date.now() / 1000 - totpAt < FRESH_TOTP_WINDOW_SECONDS;
}

/**
 * Clears the trader's unfinished authenticator setups (TOTP factors that were
 * never verified) without sending an email.
 *
 * Supabase's own `mfa.unenroll` sends the "An authenticator was removed from
 * your Edge account" security email for ANY factor, even one the trader never
 * finished setting up (supabase/auth, internal/api/mfa.go, UnenrollFactor).
 * The admin delete sends none (internal/api/admin.go, adminUserDeleteFactor).
 * A setup left half-way isn't a security event, so it is cleared quietly; a
 * verified authenticator is still removed with `mfa.unenroll`, so that email
 * stays true (V2-ST-5, #69).
 *
 * Pass factors from `mfa.listFactors()`'s `.all` (filtered to TOTP): its
 * `.totp` list holds only VERIFIED factors, so unfinished ones never show there.
 *
 * `factors` come from the signed-in trader's own `mfa.listFactors()`, and the
 * admin call is scoped to their user id. Failures are logged, not thrown:
 * a leftover unfinished factor does no harm.
 */
export async function removeUnfinishedFactors(
  admin: SupabaseClient,
  userId: string,
  factors: Array<{ id: string; status: string }>,
  label: string
): Promise<void> {
  for (const f of factors.filter((x) => x.status !== "verified")) {
    const { error } = await admin.auth.admin.mfa.deleteFactor({ id: f.id, userId });
    if (error) console.warn(`[${label}] removing an unfinished setup failed:`, error);
  }
}
