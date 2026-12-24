import { FirebaseAuthError } from "firebase-admin/auth";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => {
  /** The database's `users` tree. */
  const data: Record<string, unknown> = {};
  return {
    /** The Auth users, by uid. */
    users: new Map<string, { disabled: boolean; revoked: boolean }>(),
    data,
    /** ID tokens, by token text. */
    tokens: new Map<string, { uid: string; auth_time: number }>(),
    failures: { deleteUser: 0, remove: 0 },
  };
});

function authError(code: string): FirebaseAuthError {
  return new FirebaseAuthError({ code, message: code });
}

vi.mock("@/lib/firebase/admin", () => ({
  getAdminAuth: () => ({
    deleteUser: (uid: string) => {
      if (fake.failures.deleteUser > 0) {
        fake.failures.deleteUser -= 1;
        return Promise.reject(new Error("Auth unavailable"));
      }
      if (!fake.users.delete(uid)) {
        return Promise.reject(authError("user-not-found"));
      }
      return Promise.resolve();
    },
    getUser: (uid: string) => {
      const user = fake.users.get(uid);
      return user
        ? Promise.resolve({ disabled: user.disabled, uid })
        : Promise.reject(authError("user-not-found"));
    },
    revokeRefreshTokens: (uid: string) => {
      const user = fake.users.get(uid);
      if (!user) return Promise.reject(authError("user-not-found"));
      user.revoked = true;
      return Promise.resolve();
    },
    updateUser: (uid: string, { disabled }: { disabled: boolean }) => {
      const user = fake.users.get(uid);
      if (!user) return Promise.reject(authError("user-not-found"));
      user.disabled = disabled;
      return Promise.resolve();
    },
    verifyIdToken: (token: string, checkRevoked?: boolean) => {
      const decoded = fake.tokens.get(token);
      if (!decoded) return Promise.reject(authError("argument-error"));
      if (checkRevoked === true) {
        const user = fake.users.get(decoded.uid);
        if (!user) return Promise.reject(authError("user-not-found"));
        if (user.disabled) return Promise.reject(authError("user-disabled"));
        if (user.revoked) return Promise.reject(authError("id-token-revoked"));
      }
      return Promise.resolve(decoded);
    },
  }),
  getAdminDatabase: () => ({
    ref: (path: string) => ({
      remove: () => {
        if (fake.failures.remove > 0) {
          fake.failures.remove -= 1;
          return Promise.reject(new Error("Database unavailable"));
        }
        const uid = path.replace(/^users\//, "");
        fake.data = Object.fromEntries(
          Object.entries(fake.data).filter(([key]) => key !== uid),
        );
        return Promise.resolve();
      },
    }),
  }),
}));

import {
  authorizeAccountDeletion,
  deleteAccount,
  RECENT_SIGN_IN_MS,
} from "@/server/auth/account-deletion";
import { verifyBearerToken } from "@/server/auth/resolve-identity";

const NOW = new Date("2026-12-24T12:00:00.000Z");
const NOW_SECONDS = NOW.getTime() / 1000;
const OTHER_USER_DATA = { budgetLedgers: { "ledger-b": { name: "Rent" } } };

/** Runs the route's two steps, as one request would. */
async function requestDeletion(token: string): Promise<string> {
  const authorization = await authorizeAccountDeletion(token, NOW);
  if (authorization.kind !== "authorized") return authorization.kind;
  await deleteAccount(authorization.uid);
  return "deleted";
}

beforeEach(() => {
  fake.users = new Map([
    ["user-a", { disabled: false, revoked: false }],
    ["user-b", { disabled: false, revoked: false }],
  ]);
  fake.data = {
    "user-a": { budgetLedgers: { "ledger-a": { name: "Groceries" } } },
    "user-b": structuredClone(OTHER_USER_DATA),
  };
  fake.tokens = new Map([
    ["token-a", { auth_time: NOW_SECONDS - 60, uid: "user-a" }],
    [
      "token-a-stale",
      { auth_time: NOW_SECONDS - RECENT_SIGN_IN_MS / 1000 - 1, uid: "user-a" },
    ],
  ]);
  fake.failures = { deleteUser: 0, remove: 0 };
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("authorizeAccountDeletion", () => {
  it("authorizes a recent sign-in for its own uid", async () => {
    expect(await authorizeAccountDeletion("token-a", NOW)).toEqual({
      kind: "authorized",
      uid: "user-a",
    });
  });

  it("asks an active account for a recent sign-in", async () => {
    expect(await authorizeAccountDeletion("token-a-stale", NOW)).toEqual({
      kind: "recent-sign-in-required",
    });
  });

  it("refuses a token Firebase can't verify", async () => {
    expect(await authorizeAccountDeletion("forged", NOW)).toEqual({
      kind: "unauthorized",
    });
  });

  it("refuses a revoked token for an account that is still active", async () => {
    const userA = fake.users.get("user-a");
    if (userA) userA.revoked = true;
    expect(await authorizeAccountDeletion("token-a", NOW)).toEqual({
      kind: "unauthorized",
    });
  });

  it("lets a disabled account's revoked token finish the deletion, even when stale", async () => {
    fake.users.set("user-a", { disabled: true, revoked: true });
    expect(await authorizeAccountDeletion("token-a-stale", NOW)).toEqual({
      kind: "authorized",
      uid: "user-a",
    });
  });
});

describe("deleteAccount", () => {
  it("removes the user's data", async () => {
    await requestDeletion("token-a");
    expect(Object.keys(fake.data)).toEqual(["user-b"]);
  });

  it("removes the user's Auth user", async () => {
    await requestDeletion("token-a");
    expect([...fake.users.keys()]).toEqual(["user-b"]);
  });

  it("leaves another user's data and sign-in untouched", async () => {
    await requestDeletion("token-a");
    expect({
      data: fake.data["user-b"],
      user: fake.users.get("user-b"),
    }).toEqual({
      data: OTHER_USER_DATA,
      user: { disabled: false, revoked: false },
    });
  });

  it("leaves the account disabled when removing the data fails", async () => {
    fake.failures.remove = 1;
    await expect(requestDeletion("token-a")).rejects.toThrow();
    expect(fake.users.get("user-a")).toEqual({ disabled: true, revoked: true });
  });

  it("finishes on retry after removing the data failed", async () => {
    fake.failures.remove = 1;
    await requestDeletion("token-a").catch(() => undefined);
    expect(await requestDeletion("token-a")).toBe("deleted");
    expect({
      data: Object.keys(fake.data),
      users: [...fake.users.keys()],
    }).toEqual({ data: ["user-b"], users: ["user-b"] });
  });

  it("finishes on retry after deleting the Auth user failed", async () => {
    fake.failures.deleteUser = 2;
    await requestDeletion("token-a").catch(() => undefined);
    await requestDeletion("token-a").catch(() => undefined);
    expect(await requestDeletion("token-a")).toBe("deleted");
    expect({
      data: Object.keys(fake.data),
      users: [...fake.users.keys()],
    }).toEqual({ data: ["user-b"], users: ["user-b"] });
  });

  it("succeeds again when the account is already gone", async () => {
    await requestDeletion("token-a");
    expect(await requestDeletion("token-a")).toBe("deleted");
  });

  it("refuses an empty uid, which would address every user", async () => {
    await expect(deleteAccount("")).rejects.toThrow();
  });

  it("changes nothing for an unsafe uid", async () => {
    // Without the guard, "user-a/x" would address a child of user-a's data.
    fake.users.set("user-a/x", { disabled: false, revoked: false });
    const before = structuredClone(fake.data);
    await deleteAccount("user-a/x").catch(() => undefined);
    expect({ data: fake.data, user: fake.users.get("user-a/x") }).toEqual({
      data: before,
      user: { disabled: false, revoked: false },
    });
  });
});

describe("a token held during a failed deletion", () => {
  it("is refused by every other route's identity check", async () => {
    fake.failures.remove = 1;
    await requestDeletion("token-a").catch(() => undefined);
    expect(await verifyBearerToken("token-a")).toBeUndefined();
  });
});
