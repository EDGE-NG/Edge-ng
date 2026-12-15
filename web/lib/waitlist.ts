/**
 * Early-access waitlist (landing page "Get early access").
 *
 * Visitors are not signed in, so these rows have no user id: the table holds
 * only the email, where the visitor came from (?ref= or ?utm_source= on the
 * landing page link, e.g. x, instagram, tiktok) and when they joined.
 * Table: public.waitlist (Sheyi's migration). RLS is on with no policies, so
 * only this server connection can read or write it.
 */
import { db } from "./db";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SOURCE_RE = /^[a-z0-9_-]{1,32}$/;

/** Lower-cased, trimmed email, or null if it isn't a plausible address. */
export function normaliseWaitlistEmail(raw: unknown): string | null {
  const email = String(raw ?? "").trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) return null;
  return email;
}

/** A short tag like "x" or "tiktok", or null. Anything else is dropped, not stored. */
export function normaliseWaitlistSource(raw: unknown): string | null {
  const source = String(raw ?? "").trim().toLowerCase();
  return SOURCE_RE.test(source) ? source : null;
}

/**
 * Add an email to the waitlist. Joining twice is not an error and changes
 * nothing, so the reply never reveals whether an address was already listed.
 */
export async function joinWaitlist(email: string, source: string | null): Promise<void> {
  await db.run(
    "INSERT INTO waitlist (email, source) VALUES (?, ?) ON CONFLICT (email) DO NOTHING",
    email,
    source
  );
}
