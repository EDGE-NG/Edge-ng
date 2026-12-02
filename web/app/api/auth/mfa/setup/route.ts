import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { authClient } from "@/lib/supabase";
import { formatKey } from "@/lib/totp";

/**
 * GET /api/auth/mfa/setup
 * Starts Two-Step login enrollment exclusively via Supabase MFA (Task M2, Figma 3).
 * No fallback: if Supabase TOTP enrollment is disabled or fails, returns an error.
 */
export async function GET() {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in to set up two-step login." }, { status: 401 });
  }

  try {
    const supabase = await authClient();

    // Check existing factors: block if already verified; clean up stale unverified factors
    const { data: factorsData, error: listError } = await supabase.auth.mfa.listFactors();
    if (listError) {
      console.error("[mfa-setup] listFactors failed:", listError);
      return NextResponse.json(
        { error: "Could not start two-step login setup. Please try again later." },
        { status: 503 }
      );
    }

    const totpFactors = factorsData?.totp ?? [];
    if (totpFactors.some((f) => f.status === "verified")) {
      return NextResponse.json(
        { error: "Two-step login is already active on your account." },
        { status: 400 }
      );
    }

    for (const stale of totpFactors.filter((f) => f.status !== "verified")) {
      const { error: staleErr } = await supabase.auth.mfa.unenroll({ factorId: stale.id });
      if (staleErr) {
        console.warn("[mfa-setup] stale unenroll failed:", staleErr);
      }
    }

    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      issuer: "Edge",
      friendlyName: "Edge Authenticator",
    });

    if (error || !data?.totp?.qr_code || !data.id) {
      console.error("[mfa-setup] Supabase MFA enroll failed:", error);
      return NextResponse.json(
        { error: "Two-step login is currently unavailable. Please try again later." },
        { status: 503 }
      );
    }

    return NextResponse.json({
      ok: true,
      factorId: data.id,
      qrCode: data.totp.qr_code,
      formattedKey: formatKey(data.totp.secret),
      email: user.email,
    });
  } catch (err) {
    console.error("[mfa-setup] unexpected error:", err);
    return NextResponse.json(
      { error: "Could not start two-step login setup. Please try again later." },
      { status: 500 }
    );
  }
}
