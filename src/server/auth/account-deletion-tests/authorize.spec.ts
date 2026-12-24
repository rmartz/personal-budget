import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", async () => {
  const { fakeAuth, fakeDatabase } =
    await import("@/server/auth/account-deletion-tests/fake-firebase");
  return { getAdminAuth: () => fakeAuth, getAdminDatabase: () => fakeDatabase };
});
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));

import { authorizeAccountDeletion } from "@/server/auth/account-deletion";
import { fake } from "@/server/auth/account-deletion-tests/fake-firebase";
import { NOW, resetFake } from "@/server/auth/account-deletion-tests/setup";

const OPTIONS = { localTestUserUid: undefined, now: NOW };

beforeEach(resetFake);

describe("authorizeAccountDeletion", () => {
  it("authorizes a recent sign-in for its own uid", async () => {
    expect(await authorizeAccountDeletion("token-a", OPTIONS)).toEqual({
      kind: "authorized",
      uid: "user-a",
    });
  });

  it("asks an active account for a recent sign-in", async () => {
    expect(await authorizeAccountDeletion("token-a-stale", OPTIONS)).toEqual({
      kind: "recent-sign-in-required",
    });
  });

  it("doesn't count a restored session as a recent sign-in", async () => {
    expect(await authorizeAccountDeletion("token-a-restored", OPTIONS)).toEqual(
      { kind: "recent-sign-in-required" },
    );
  });

  it("counts a custom sign-in for the local test user of this host", async () => {
    fake.users.set("local-test:me", { disabled: false, revoked: false });
    expect(
      await authorizeAccountDeletion("token-test-user", {
        localTestUserUid: "local-test:me",
        now: NOW,
      }),
    ).toEqual({ kind: "authorized", uid: "local-test:me" });
  });

  it("doesn't count a custom sign-in for another host's test user", async () => {
    fake.users.set("local-test:me", { disabled: false, revoked: false });
    expect(
      await authorizeAccountDeletion("token-test-user", {
        localTestUserUid: "local-test:other",
        now: NOW,
      }),
    ).toEqual({ kind: "recent-sign-in-required" });
  });

  it("refuses a token Firebase can't verify", async () => {
    expect(await authorizeAccountDeletion("forged", OPTIONS)).toEqual({
      kind: "unauthorized",
    });
  });

  it("refuses a revoked token for an active account", async () => {
    fake.users.set("user-a", { disabled: false, revoked: true });
    expect(await authorizeAccountDeletion("token-a", OPTIONS)).toEqual({
      kind: "unauthorized",
    });
  });

  it("refuses an account disabled for another reason", async () => {
    fake.users.set("user-a", { disabled: true, revoked: true });
    expect(await authorizeAccountDeletion("token-a", OPTIONS)).toEqual({
      kind: "unauthorized",
    });
  });

  it("lets a revoked, stale token finish a deletion that has begun", async () => {
    fake.users.set("user-a", { disabled: true, revoked: true });
    fake.db["accountDeletions"] = {
      "user-a": { startedAt: "2026-12-24T11:00:00.000Z" },
    };
    expect(await authorizeAccountDeletion("token-a-stale", OPTIONS)).toEqual({
      kind: "authorized",
      uid: "user-a",
    });
  });

  it("lets a stale token finish a deletion once the Auth user is gone", async () => {
    fake.users.delete("user-a");
    fake.db["accountDeletions"] = {
      "user-a": { startedAt: "2026-12-24T11:00:00.000Z" },
    };
    expect(await authorizeAccountDeletion("token-a-stale", OPTIONS)).toEqual({
      kind: "authorized",
      uid: "user-a",
    });
  });

  it("asks for a recent sign-in while a recorded deletion's account is still active", async () => {
    fake.db["accountDeletions"] = {
      "user-a": { startedAt: "2026-12-24T11:00:00.000Z" },
    };
    expect(await authorizeAccountDeletion("token-a-stale", OPTIONS)).toEqual({
      kind: "recent-sign-in-required",
    });
  });
});
