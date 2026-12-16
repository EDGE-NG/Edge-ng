import { NextResponse } from "next/server";
import { tooManyAttempts } from "@/lib/rate-limit";
import { joinWaitlist, normaliseWaitlistEmail, normaliseWaitlistSource } from "@/lib/waitlist";

/**
 * POST { email, source?, company? } -> add the email to the early-access
 * waitlist. `company` is a hidden field people never see; bots that fill it
 * get the normal success reply and nothing is stored.
 *
 * JSON in -> JSON out (the landing page script). A plain form post (no
 * JavaScript) is redirected back to the landing page instead.
 */
export async function POST(req: Request) {
  const isJson = (req.headers.get("content-type") ?? "").includes("application/json");
  const reply = (status: number, result: "joined" | "invalid" | "busy" | "error", message: string) =>
    isJson
      ? NextResponse.json(status === 200 ? { ok: true, message } : { error: message }, { status })
      : NextResponse.redirect(new URL(`/?waitlist=${result}#start`, req.url), 303);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (await tooManyAttempts(`waitlist:${ip}`, 5, 60 * 60_000)) {
    return reply(429, "busy", "Too many tries. Try again in an hour.");
  }

  let body: Record<string, unknown> = {};
  if (isJson) {
    body = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
  } else {
    const form = await req.formData().catch(() => null);
    if (form) body = Object.fromEntries(form.entries());
  }

  const joined = "You're on the list. We'll email you when early access opens.";
  if (String(body.company ?? "").trim()) return reply(200, "joined", joined);

  const email = normaliseWaitlistEmail(body.email);
  if (!email) return reply(400, "invalid", "Enter a valid email address.");

  try {
    await joinWaitlist(email, normaliseWaitlistSource(body.source));
  } catch (err) {
    console.error("[waitlist] could not save:", err);
    return reply(503, "error", "We couldn't add you just now. Try again in a few minutes.");
  }
  return reply(200, "joined", joined);
}
