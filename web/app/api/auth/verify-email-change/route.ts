import { NextResponse } from "next/server";
import { clearAttempts, getUser, tooManyAttempts } from "@/lib/auth";
import { authClient } from "@/lib/supabase";

/**
 * POST /api/auth/verify-email-change
 * Confirms both the code sent to the new email and the code sent to the current email
 * to satisfy Supabase's double_confirm_changes policy (Task M7, Figma 81).
 */
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Your session expired. Please sign in again." }, { status: 401 });
  }

  if (await tooManyAttempts(`verify-email-change:${user.id}`, 10, 15 * 60_000)) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": "900" } }
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    newEmail?: string;
    oldCode?: string;
    newCode?: string;
    skipNew?: boolean;
  };
  const newEmail = String(body.newEmail ?? "").trim().toLowerCase();
  const oldCode = String(body.oldCode ?? "").trim();
  const newCode = String(body.newCode ?? "").trim();
  const skipNew = Boolean(body.skipNew);

  if (!newEmail || !newEmail.includes("@")) {
    return NextResponse.json({ error: "New email address is required." }, { status: 400 });
  }
  if (!/^\d{6}$/.test(oldCode)) {
    return NextResponse.json(
      { error: "Please enter the 6-digit code sent to your current email address.", newVerified: skipNew },
      { status: 400 }
    );
  }
  if (!skipNew && !/^\d{6}$/.test(newCode)) {
    return NextResponse.json(
      { error: "Please enter the 6-digit code sent to your new email address." },
      { status: 400 }
    );
  }

  const supabase = await authClient();

  // 1. Verify code sent to the new email (unless already verified in a prior attempt)
  if (!skipNew) {
    const { error: newErr } = await supabase.auth.verifyOtp({
      email: newEmail,
      token: newCode,
      type: "email_change",
    });
    if (newErr) {
      return NextResponse.json(
        { error: "The code sent to your new email is incorrect or has expired." },
        { status: 400 }
      );
    }
  }

  // 2. Verify code sent to the current (old) email
  const { error: oldErr } = await supabase.auth.verifyOtp({
    email: user.email,
    token: oldCode,
    type: "email_change",
  });
  if (oldErr) {
    return NextResponse.json(
      {
        error: "The code sent to your current email is incorrect or has expired. Check it or click Resend codes.",
        newVerified: true,
      },
      { status: 400 }
    );
  }

  // 3. Confirm that Supabase has applied the change
  const { data: updatedData } = await supabase.auth.getUser();
  if (updatedData.user?.email?.toLowerCase() !== newEmail) {
    return NextResponse.json(
      { error: "Email change incomplete. Both addresses must be confirmed." },
      { status: 400 }
    );
  }

  await clearAttempts(`verify-email-change:${user.id}`).catch(() => {});

  return NextResponse.json({
    ok: true,
    email: newEmail,
  });
}
