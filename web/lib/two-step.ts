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
