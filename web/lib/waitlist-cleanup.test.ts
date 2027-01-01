import { beforeEach, describe, expect, it, vi } from "vitest";

const run = vi.fn<(text: string, ...params: unknown[]) => Promise<number>>();
vi.mock("./db", () => ({ db: { run: (text: string, ...params: unknown[]) => run(text, ...params) } }));
vi.mock("./supabase", () => ({ adminClient: () => ({}) }));

import { confirmedEmails, removeSignedUpFromWaitlist, type AuthUserEmail } from "./waitlist-cleanup";

const confirmed = (email: string): AuthUserEmail => ({ email, email_confirmed_at: "2027-01-01T10:00:00Z" });

beforeEach(() => {
  run.mockReset();
  run.mockResolvedValue(0);
});

describe("confirmedEmails", () => {
  it("keeps only accounts whose email is confirmed, lower-cased", () => {
    expect(
      confirmedEmails([
        confirmed("Trader@Example.com"),
        { email: "pending@example.com", email_confirmed_at: null },
        { email: null, email_confirmed_at: "2027-01-01T10:00:00Z" },
        {},
      ])
    ).toEqual(["trader@example.com"]);
  });
});

describe("removeSignedUpFromWaitlist", () => {
  it("deletes the waitlist rows of confirmed accounts only", async () => {
    run.mockResolvedValue(1);
    const n = await removeSignedUpFromWaitlist(async () => [
      confirmed("a@example.com"),
      { email: "unconfirmed@example.com", email_confirmed_at: null },
    ]);
    expect(n).toBe(1);
    expect(run).toHaveBeenCalledTimes(1);
    const [sql, emails] = run.mock.calls[0];
    expect(sql).toMatch(/^DELETE FROM waitlist WHERE email = ANY\(\?::text\[\]\)$/);
    expect(emails).toEqual(["a@example.com"]);
  });

  it("reads every page of accounts", async () => {
    const pages: number[] = [];
    await removeSignedUpFromWaitlist(async (page, perPage) => {
      pages.push(page);
      if (page === 1) return Array.from({ length: perPage }, (_, i) => confirmed(`u${i}@example.com`));
      return [confirmed("last@example.com")];
    });
    expect(pages).toEqual([1, 2]);
    const emails = run.mock.calls[0][1] as string[];
    expect(emails).toHaveLength(1001);
    expect(emails).toContain("last@example.com");
  });

  it("does nothing when no account is confirmed", async () => {
    expect(await removeSignedUpFromWaitlist(async () => [])).toBe(0);
    expect(run).not.toHaveBeenCalled();
  });

  it("deletes nothing if Supabase Auth can't be read", async () => {
    await expect(
      removeSignedUpFromWaitlist(async (page) => {
        if (page === 2) throw new Error("auth down");
        return Array.from({ length: 1000 }, (_, i) => confirmed(`u${i}@example.com`));
      })
    ).rejects.toThrow("auth down");
    expect(run).not.toHaveBeenCalled();
  });
});
