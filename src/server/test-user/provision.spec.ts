import { FirebaseAuthError } from "firebase-admin/auth";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", () => ({
  getAdminApp: vi.fn(),
  getAdminAuth: vi.fn(),
  getAdminDatabase: vi.fn(),
}));

import {
  getAdminApp,
  getAdminAuth,
  getAdminDatabase,
} from "@/lib/firebase/admin";
import { STAGING_DATABASE_URL } from "@/server/test-user/gate";
import { provisionTestUser } from "@/server/test-user/provision";
import { buildProfiles } from "@/server/test-user/staging-profiles";

const createCustomToken = vi.fn();
const createUser = vi.fn();
const ref = vi.fn();
const set = vi.fn();
const remove = vi.fn();
const updateUser = vi.fn();

function setAdminDatabaseUrl(databaseURL: string): void {
  vi.mocked(getAdminApp).mockReturnValue({ options: { databaseURL } } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  createCustomToken.mockResolvedValue("custom-token");
  createUser.mockResolvedValue({});
  ref.mockReturnValue({ remove, set });
  setAdminDatabaseUrl(STAGING_DATABASE_URL);
  vi.mocked(getAdminAuth).mockReturnValue({
    createCustomToken,
    createUser,
    updateUser,
  } as never);
  vi.mocked(getAdminDatabase).mockReturnValue({ ref } as never);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("provisionTestUser", () => {
  it("clears the deletion record of a test user deleted earlier", async () => {
    await provisionTestUser("walk-1", "keep");
    expect(ref.mock.calls).toContainEqual([
      "accountDeletions/local-test:walk-1",
    ]);
  });

  it("mints a token for the reserved uid", async () => {
    await expect(provisionTestUser("walk-1", "keep")).resolves.toBe(
      "custom-token",
    );
    expect(createCustomToken).toHaveBeenCalledExactlyOnceWith(
      "local-test:walk-1",
    );
  });

  it("does nothing when the Admin app was created for another project", async () => {
    setAdminDatabaseUrl("https://other-default-rtdb.firebaseio.com");
    await expect(provisionTestUser("walk-1", "sample")).rejects.toThrow(
      "not on staging",
    );
    expect(
      [createUser, createCustomToken, ref].map((f) => f.mock.calls),
    ).toEqual([[], [], []]);
  });

  it("creates the user without a password", async () => {
    await provisionTestUser("walk-1", "keep");
    expect(createUser).toHaveBeenCalledExactlyOnceWith({
      uid: "local-test:walk-1",
      displayName: "walk-1",
      email: "walk-1@local.staging.test",
      emailVerified: true,
    });
  });

  it.each(["uid-already-exists", "email-already-exists"])(
    "carries on when creation fails with %s",
    async (code) => {
      createUser.mockRejectedValue(
        new FirebaseAuthError({ code, message: "exists" }),
      );
      await expect(provisionTestUser("walk-1", "keep")).resolves.toBe(
        "custom-token",
      );
    },
  );

  it("re-enables an existing test user a part-way deletion left disabled", async () => {
    createUser.mockRejectedValue(
      new FirebaseAuthError({ code: "uid-already-exists", message: "exists" }),
    );
    await provisionTestUser("walk-1", "keep");
    expect(updateUser).toHaveBeenCalledExactlyOnceWith("local-test:walk-1", {
      disabled: false,
    });
  });

  it("rethrows any other creation failure", async () => {
    const failure = new FirebaseAuthError({
      code: "insufficient-permission",
      message: "no access",
    });
    createUser.mockRejectedValue(failure);
    await expect(provisionTestUser("walk-1", "keep")).rejects.toBe(failure);
  });

  it("writes only under the test user's own paths", async () => {
    await provisionTestUser("walk-1", "sample");
    expect(ref.mock.calls).toEqual([
      ["accountDeletions/local-test:walk-1"],
      ["/users/local-test:walk-1"],
    ]);
  });

  it("replaces the data with the seed's active profile for sample", async () => {
    const now = new Date("2026-12-16T12:00:00.000Z");
    vi.useFakeTimers({ now, toFake: ["Date"] });
    await provisionTestUser("walk-1", "sample");
    expect(set).toHaveBeenCalledExactlyOnceWith(buildProfiles(now).active);
  });

  it("clears the data for empty", async () => {
    await provisionTestUser("walk-1", "empty");
    expect(set).toHaveBeenCalledExactlyOnceWith({});
  });

  it("leaves the data alone for keep", async () => {
    await provisionTestUser("walk-1", "keep");
    expect(set).not.toHaveBeenCalled();
  });
});
