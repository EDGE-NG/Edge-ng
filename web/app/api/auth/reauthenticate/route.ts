import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { clearAttempts, getUser, tooManyAttempts } from "@/lib/auth";
import { anonKey, authClient, supabaseUrl } from "@/lib/supabase";

/**
 * POST /api/auth/reauthenticate
 * "Confirm it is you" (Task M6, Figma 82): verifies current password with an
 * isolated client (persistSession: false) and, when a verified TOTP factor is
 * enrolled, verifies the 6-digit code via Supabase MFA to upgrade to aal2.
 */
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Your session expired. Please sign in again." }, { status: 401 });
  }

  if (user.isGoogle) {
    return NextResponse.json(
      { error: "You sign in with Google and do not have a password. Set a password first via reset password." },
      { status: 400 }
    );
  }

  if (await tooManyAttempts(`reauth:${user.id}`, 10, 10 * 60_000)) {
    return NextResponse.json(
      { error: "Too many failed attempts. Please wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": "600" } }
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    password?: string;
    code?: string;
  };

  const password = String(body.password ?? "");
  const rawCode = String(body.code ?? "").trim();

  if (!password) {
    return NextResponse.json({ error: "Enter your password." }, { status: 400 });
  }

  // Verify password without overwriting the cookie-bound session
  const verifyClient = createClient(supabaseUrl(), anonKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: pwErr } = await verifyClient.auth.signInWithPassword({
    email: user.email,
    password,
  });
  if (pwErr) {
    return NextResponse.json({ error: "Incorrect password. Check it and try again." }, { status: 400 });
  }

  const supabase = await authClient();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const verifiedTotp = factors?.totp?.find((f) => f.status === "verified");

  if (verifiedTotp) {
    const cleanCode = rawCode.replace(/\D/g, "");
    if (!/^\d{6}$/.test(cleanCode)) {
      return NextResponse.json(
        { error: "Enter the 6-digit code from your authenticator app." },
        { status: 400 }
      );
    }

    const challenge = await supabase.auth.mfa.challenge({ factorId: verifiedTotp.id });
    if (challenge.error || !challenge.data) {
      return NextResponse.json(
        { error: "Could not verify your authenticator code. Please try again." },
        { status: 400 }
      );
    }

    const verifyRes = await supabase.auth.mfa.verify({
      factorId: verifiedTotp.id,
      challengeId: challenge.data.id,
      code: cleanCode,
    });
    if (verifyRes.error) {
      return NextResponse.json(
        { error: "That 6-digit code is incorrect or has expired." },
        { status: 400 }
      );
    }
  }

  await clearAttempts(`reauth:${user.id}`).catch(() => {});

  return NextResponse.json({ ok: true });
}
