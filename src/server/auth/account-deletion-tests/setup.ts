import {
  fake,
  type FakeToken,
} from "@/server/auth/account-deletion-tests/fake-firebase";

export const NOW = new Date("2026-12-24T12:00:00.000Z");
/** Deletes without waiting between retries, stamping `NOW`. */
export const DELETE_OPTIONS = { clock: () => NOW, retryDelaysMs: [0, 0] };
const NOW_SECONDS = NOW.getTime() / 1000;
export const OTHER_USER_DATA = {
  budgetLedgers: { "ledger-b": { name: "Rent" } },
};

function token(
  uid: string,
  secondsAgo: number,
  provider = "password",
): FakeToken {
  return {
    auth_time: NOW_SECONDS - secondsAgo,
    firebase: { sign_in_provider: provider },
    uid,
  };
}

/** Two active users with data; tokens for user A of each kind. */
export function resetFake(): void {
  fake.users = new Map([
    ["user-a", { disabled: false, revoked: false }],
    ["user-b", { disabled: false, revoked: false }],
  ]);
  fake.db = {
    users: {
      "user-a": { budgetLedgers: { "ledger-a": { name: "Groceries" } } },
      "user-b": structuredClone(OTHER_USER_DATA),
    },
  };
  fake.tokens = new Map([
    ["token-a", token("user-a", 60)],
    ["token-a-stale", token("user-a", 5 * 60 + 1)],
    ["token-a-restored", token("user-a", 60, "custom")],
    ["token-test-user", token("local-test:me", 60, "custom")],
  ]);
  fake.failures = {
    deleteUser: 0,
    remove: 0,
    revokeRefreshTokens: 0,
    updateUser: 0,
  };
}
