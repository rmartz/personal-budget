import * as Sentry from "@sentry/nextjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", async () => {
  const { fakeAuth, fakeDatabase } =
    await import("@/server/auth/account-deletion-tests/fake-firebase");
  return { getAdminAuth: () => fakeAuth, getAdminDatabase: () => fakeDatabase };
});
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));

import {
  authorizeAccountDeletion,
  deleteAccount,
  DELETION_STEP_ATTEMPTS,
} from "@/server/auth/account-deletion";
import {
  fake,
  fakeAuth,
} from "@/server/auth/account-deletion-tests/fake-firebase";
import {
  DELETE_OPTIONS,
  NOW,
  OTHER_USER_DATA,
  resetFake,
} from "@/server/auth/account-deletion-tests/setup";
import { verifyBearerToken } from "@/server/auth/resolve-identity";

/** Runs the route's two steps, as one request would. */
async function requestDeletion(token: string): Promise<string> {
  const authorization = await authorizeAccountDeletion(token, {
    localTestUserUid: undefined,
    now: NOW,
  });
  if (authorization.kind !== "authorized") return authorization.kind;
  await deleteAccount(authorization.uid, DELETE_OPTIONS);
  return "deleted";
}

function users(): Record<string, unknown> {
  return fake.db["users"] as Record<string, unknown>;
}

function deletionOfA(): unknown {
  return (fake.db["accountDeletions"] as Record<string, unknown> | undefined)?.[
    "user-a"
  ];
}

beforeEach(resetFake);

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("deleteAccount", () => {
  it("removes the user's data", async () => {
    await requestDeletion("token-a");
    expect(Object.keys(users())).toEqual(["user-b"]);
  });

  it("removes the user's Auth user", async () => {
    await requestDeletion("token-a");
    expect([...fake.users.keys()]).toEqual(["user-b"]);
  });

  it("records the deletion as finished, with its times only", async () => {
    await requestDeletion("token-a");
    expect(deletionOfA()).toEqual({
      finishedAt: "2026-12-24T12:00:00.000Z",
      startedAt: "2026-12-24T12:00:00.000Z",
    });
  });

  it("leaves another user's data and sign-in untouched", async () => {
    await requestDeletion("token-a");
    expect({ data: users()["user-b"], user: fake.users.get("user-b") }).toEqual(
      { data: OTHER_USER_DATA, user: { disabled: false, revoked: false } },
    );
  });

  it("rides out a failure that clears up within the request", async () => {
    fake.failures.remove = DELETION_STEP_ATTEMPTS - 1;
    expect(await requestDeletion("token-a")).toBe("deleted");
  });

  it("leaves the account disabled, with the deletion recorded, when removing the data keeps failing", async () => {
    fake.failures.remove = DELETION_STEP_ATTEMPTS;
    await requestDeletion("token-a").catch(() => undefined);
    expect({
      record: deletionOfA(),
      user: fake.users.get("user-a"),
    }).toEqual({
      record: { startedAt: "2026-12-24T12:00:00.000Z" },
      user: { disabled: true, revoked: true },
    });
  });

  it("reports a deletion that keeps failing to Sentry by uid only", async () => {
    fake.failures.remove = DELETION_STEP_ATTEMPTS;
    await requestDeletion("token-a").catch(() => undefined);
    expect(vi.mocked(Sentry.captureException).mock.calls[0]?.[1]).toEqual({
      extra: { uid: "user-a" },
      tags: { operation: "account-deletion" },
    });
  });

  it("lets a stale token retry after removing the data failed", async () => {
    fake.failures.remove = DELETION_STEP_ATTEMPTS;
    await requestDeletion("token-a").catch(() => undefined);
    expect(await requestDeletion("token-a-stale")).toBe("deleted");
  });

  it("leaves nothing behind once a retry after removing the data failed", async () => {
    fake.failures.remove = DELETION_STEP_ATTEMPTS;
    await requestDeletion("token-a").catch(() => undefined);
    await requestDeletion("token-a-stale");
    expect({
      data: Object.keys(users()),
      users: [...fake.users.keys()],
    }).toEqual({ data: ["user-b"], users: ["user-b"] });
  });

  it("leaves nothing behind once a retry after deleting the Auth user failed", async () => {
    fake.failures.deleteUser = DELETION_STEP_ATTEMPTS;
    await requestDeletion("token-a").catch(() => undefined);
    await requestDeletion("token-a");
    expect({
      data: Object.keys(users()),
      users: [...fake.users.keys()],
    }).toEqual({ data: ["user-b"], users: ["user-b"] });
  });

  it("withdraws the record, so the user can still write, when disabling keeps failing", async () => {
    fake.failures.updateUser = DELETION_STEP_ATTEMPTS;
    await requestDeletion("token-a").catch(() => undefined);
    expect(deletionOfA()).toBeUndefined();
  });

  it("puts back a record a concurrent request withdrew before removing data", async () => {
    const revoke = fakeAuth.revokeRefreshTokens;
    vi.spyOn(fakeAuth, "revokeRefreshTokens").mockImplementationOnce((uid) => {
      // Another request's failed try withdraws the record meanwhile.
      fake.db["accountDeletions"] = {};
      return revoke(uid);
    });
    fake.failures.remove = DELETION_STEP_ATTEMPTS;
    await requestDeletion("token-a").catch(() => undefined);
    expect(deletionOfA()).toEqual({ startedAt: "2026-12-24T12:00:00.000Z" });
  });

  it("keeps the record when revoking fails after the account was disabled", async () => {
    fake.failures.revokeRefreshTokens = DELETION_STEP_ATTEMPTS;
    await requestDeletion("token-a").catch(() => undefined);
    expect(deletionOfA()).toEqual({ startedAt: "2026-12-24T12:00:00.000Z" });
  });

  it("finishes on retry after disabling the account failed", async () => {
    fake.failures.updateUser = DELETION_STEP_ATTEMPTS;
    await requestDeletion("token-a").catch(() => undefined);
    expect(await requestDeletion("token-a")).toBe("deleted");
  });

  it("finishes on retry after revoking the account's tokens failed", async () => {
    fake.failures.revokeRefreshTokens = DELETION_STEP_ATTEMPTS;
    await requestDeletion("token-a").catch(() => undefined);
    expect(await requestDeletion("token-a-stale")).toBe("deleted");
  });

  it("removes data written while the Auth user was being deleted", async () => {
    const deleteUser = fakeAuth.deleteUser;
    vi.spyOn(fakeAuth, "deleteUser").mockImplementationOnce((uid) => {
      (fake.db["users"] as Record<string, unknown>)["user-a"] = { late: 1 };
      return deleteUser(uid);
    });
    await requestDeletion("token-a");
    expect(Object.keys(users())).toEqual(["user-b"]);
  });

  it("waits before retrying a failed step", async () => {
    vi.useFakeTimers();
    fake.failures.remove = 1;
    const deletion = deleteAccount("user-a", {
      clock: () => NOW,
      retryDelaysMs: [1000, 1000],
    });
    await vi.advanceTimersByTimeAsync(999);
    const before = Object.keys(users());
    await vi.advanceTimersByTimeAsync(1);
    await deletion;
    expect(before).toEqual(["user-a", "user-b"]);
  });

  it("keeps the first start time on a retry", async () => {
    fake.failures.remove = DELETION_STEP_ATTEMPTS;
    await requestDeletion("token-a").catch(() => undefined);
    await deleteAccount("user-a", {
      ...DELETE_OPTIONS,
      clock: () => new Date("2026-12-24T13:00:00.000Z"),
    });
    expect(deletionOfA()).toEqual({
      finishedAt: "2026-12-24T13:00:00.000Z",
      startedAt: "2026-12-24T12:00:00.000Z",
    });
  });

  it("succeeds again when the account is already gone", async () => {
    await requestDeletion("token-a");
    expect(await requestDeletion("token-a")).toBe("deleted");
  });

  it("refuses an empty uid, which would address every user", async () => {
    await expect(deleteAccount("", DELETE_OPTIONS)).rejects.toThrow();
  });

  it("changes nothing for an unsafe uid", async () => {
    // Without the guard, "user-a/x" would address a child of user-a's data.
    fake.users.set("user-a/x", { disabled: false, revoked: false });
    const before = structuredClone(fake.db);
    await deleteAccount("user-a/x", DELETE_OPTIONS).catch(() => undefined);
    expect({ db: fake.db, user: fake.users.get("user-a/x") }).toEqual({
      db: before,
      user: { disabled: false, revoked: false },
    });
  });
});

describe("a token held during a failed deletion", () => {
  it("is refused by the bearer identity check other routes use", async () => {
    fake.failures.remove = DELETION_STEP_ATTEMPTS;
    await requestDeletion("token-a").catch(() => undefined);
    expect(await verifyBearerToken("token-a")).toBeUndefined();
  });
});
