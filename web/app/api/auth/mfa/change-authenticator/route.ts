import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { adminClient, authClient } from "@/lib/supabase";
import { formatKey } from "@/lib/totp";
import { hasFreshTotpAal2, removeUnfinishedFactors } from "@/lib/two-step";

/**
 * POST /api/auth/mfa/change-authenticator
 * Requires fresh aal2 (code from current authenticator entered within 5 minutes).
 * Step "start": enrolls a new TOTP factor via Supabase MFA (no fallback).
 * Step "confirm": verifies the 6-digit code and unenrolls older TOTP factors (Task M8, Figma 86).
 */
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const supabase = await authClient();
  if (!(await hasFreshTotpAal2(supabase))) {
    return NextResponse.json(
      { error: "Verify a fresh 6-digit code from your current authenticator app first.", requiresAal2: true },
      { status: 403 }
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    action?: "start" | "confirm";
    factorId?: string;
    code?: string;
  };

  if (body.action === "start") {
    const { data: list } = await supabase.auth.mfa.listFactors();
    // quietly: unenroll would email "authenticator removed" for an unfinished setup (#69)
    // listFactors() puts only VERIFIED factors in .totp; unfinished ones are only in .all
    await removeUnfinishedFactors(
      adminClient(),
      user.id,
      (list?.all ?? []).filter((f) => f.factor_type === "totp"),
      "mfa-change-authenticator"
    );

    const res = await supabase.auth.mfa.enroll({
      factorType: "totp",
      issuer: "Edge",
      friendlyName: `Edge Authenticator (${Date.now()})`,
    });

    if (res.error || !res.data?.totp?.qr_code || !res.data.id) {
      console.error("[mfa-change-authenticator] enroll failed:", res.error);
      return NextResponse.json(
        { error: "Could not start authenticator setup. Please try again later." },
        { status: 503 }
      );
    }

    return NextResponse.json({
      factorId: res.data.id,
      formattedKey: formatKey(res.data.totp.secret),
      qrCode: res.data.totp.qr_code,
    });
  }

  // Confirm replacement
  const code = String(body.code ?? "").replace(/\D/g, "");
  const factorId = String(body.factorId ?? "").trim();

  if (!factorId) {
    return NextResponse.json({ error: "Setup session expired. Please try again." }, { status: 400 });
  }
  if (!/^\d{6}$/.test(code)) {
    return NextResponse.json({ error: "Enter the 6-digit code from your new authenticator." }, { status: 400 });
  }

  const ch = await supabase.auth.mfa.challenge({ factorId });
  if (ch.error || !ch.data) {
    return NextResponse.json(
      { error: "Could not verify code. Please try again." },
      { status: 400 }
    );
  }

  const vr = await supabase.auth.mfa.verify({
    factorId,
    challengeId: ch.data.id,
    code,
  });
  if (vr.error) {
    return NextResponse.json(
      { error: "That 6-digit code is incorrect. Check your new authenticator and try again." },
      { status: 400 }
    );
  }

  // Unenroll older TOTP factors so the old authenticator stops working immediately
  const { data: list, error: listErr } = await supabase.auth.mfa.listFactors();
  if (listErr) {
    console.error("[mfa-change-authenticator] listFactors after verify failed:", listErr);
    return NextResponse.json(
      { error: "Your new authenticator is set up, but we couldn't remove the old one. Try again." },
      { status: 500 }
    );
  }
  const others = (list?.all ?? []).filter((f) => f.factor_type === "totp" && f.id !== factorId);
  // unfinished setups go quietly; the old verified authenticator goes with
  // unenroll, so the trader gets the true "authenticator removed" email (#69)
  await removeUnfinishedFactors(adminClient(), user.id, others, "mfa-change-authenticator");
  for (const f of others) {
    if (f.status === "verified") {
      const { error: unenrollErr } = await supabase.auth.mfa.unenroll({ factorId: f.id });
      if (unenrollErr) {
        console.error("[mfa-change-authenticator] unenroll old factor failed:", unenrollErr);
        return NextResponse.json(
          { error: "Your new authenticator is set up, but we couldn't remove the old one. Try again." },
          { status: 500 }
        );
      }
    }
  }

  return NextResponse.json({ ok: true });
}
