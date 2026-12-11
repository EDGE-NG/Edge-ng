import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("./db", () => ({ db: {}, json: (v: unknown, d: unknown) => v ?? d }));
import { removeUnfinishedFactors } from "./two-step";

function fakeAdmin(fail = false) {
  const deleteFactor = vi.fn(async () => ({ data: null, error: fail ? new Error("nope") : null }));
  return { admin: { auth: { admin: { mfa: { deleteFactor } } } } as unknown as SupabaseClient, deleteFactor };
}

describe("removeUnfinishedFactors (#69: no false 'authenticator removed' email)", () => {
  it("deletes only unverified factors, with the admin call, scoped to the user", async () => {
    const { admin, deleteFactor } = fakeAdmin();
    await removeUnfinishedFactors(
      admin,
      "user-1",
      [
        { id: "a", status: "unverified" },
        { id: "b", status: "verified" },
        { id: "c", status: "unverified" },
      ],
      "test"
    );
    expect(deleteFactor.mock.calls).toEqual([[{ id: "a", userId: "user-1" }], [{ id: "c", userId: "user-1" }]]);
  });

  it("never touches a verified authenticator", async () => {
    const { admin, deleteFactor } = fakeAdmin();
    await removeUnfinishedFactors(admin, "user-1", [{ id: "b", status: "verified" }], "test");
    expect(deleteFactor).not.toHaveBeenCalled();
  });

  it("logs and carries on when a delete fails", async () => {
    const { admin, deleteFactor } = fakeAdmin(true);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(
      removeUnfinishedFactors(admin, "user-1", [{ id: "a", status: "unverified" }, { id: "c", status: "unverified" }], "test")
    ).resolves.toBeUndefined();
    expect(deleteFactor).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});
