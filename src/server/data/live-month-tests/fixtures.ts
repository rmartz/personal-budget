import { vi } from "vitest";

import { getAdminDatabase } from "@/lib/firebase/admin";

// The specs that use this mock `@/lib/firebase/admin` themselves.

/** A read-only stand-in for the Admin SDK over `root`. */
function refAt(root: unknown, path: string): unknown {
  let value: unknown = root;
  for (const key of path.split("/").filter(Boolean)) {
    value =
      value !== null && typeof value === "object"
        ? ((value as Record<string, unknown>)[key] ?? null)
        : null;
  }
  // Every month is in range, for `listReconciliations`.
  const inRange = { endAt: () => refAt(root, path) };
  return {
    child: (child: string) => refAt(root, `${path}/${child}`),
    orderByKey: () => ({ startAt: () => inRange }),
    get: () =>
      Promise.resolve({ exists: () => value !== null, val: () => value }),
  };
}

/** Stores `user` with one ledger, so reading the ledgers creates none. */
export function storeUser(user: Record<string, unknown>) {
  const stored = { budgetLedgers: { everyday: { name: "Everyday" } }, ...user };
  vi.mocked(getAdminDatabase).mockReturnValue({
    ref: (path: string) => refAt({ users: { "uid-1": stored } }, path),
  } as never);
}
