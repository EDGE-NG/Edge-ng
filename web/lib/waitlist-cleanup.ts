/**
 * Early-access waitlist retention (#124, decided by Daniel 2027-01-01): an
 * email stays on the list until that person signs up. Then it's deleted.
 *
 * The daily job (/api/account/purge) calls removeSignedUpFromWaitlist(). It
 * reads every account from Supabase Auth with the admin API, keeps those
 * whose email is confirmed (email sign-up after the 6-digit code, or
 * Google), and deletes those addresses from public.waitlist. This also
 * covers accounts made before this job existed and accounts that change
 * their email to a listed one.
 *
 * Removal on request ("email us") is done by hand: see "Early-access
 * waitlist" in web/README.md.
 */
import { db } from "./db";
import { adminClient } from "./supabase";

export interface AuthUserEmail {
  email?: string | null;
  email_confirmed_at?: string | null;
}

/** One page of Supabase Auth users (pages start at 1). */
export type ListUsersPage = (page: number, perPage: number) => Promise<AuthUserEmail[]>;

const PER_PAGE = 1000;

/** Lower-cased emails of accounts whose address is confirmed. */
export function confirmedEmails(users: AuthUserEmail[]): string[] {
  return users.flatMap((u) => (u.email && u.email_confirmed_at ? [u.email.trim().toLowerCase()] : []));
}

const listWithAdminApi: ListUsersPage = async (page, perPage) => {
  const { data, error } = await adminClient().auth.admin.listUsers({ page, perPage });
  if (error) throw error;
  return data.users;
};

/**
 * Delete the waitlist rows of people who now have a confirmed account.
 * Returns the number of rows deleted. Throws if Supabase Auth can't be
 * read, so nothing is deleted on a partial list.
 */
export async function removeSignedUpFromWaitlist(listPage: ListUsersPage = listWithAdminApi): Promise<number> {
  const emails = new Set<string>();
  for (let page = 1; ; page++) {
    const users = await listPage(page, PER_PAGE);
    for (const email of confirmedEmails(users)) emails.add(email);
    if (users.length < PER_PAGE) break;
  }
  if (emails.size === 0) return 0;
  return db.run("DELETE FROM waitlist WHERE email = ANY(?::text[])", [...emails]);
}
