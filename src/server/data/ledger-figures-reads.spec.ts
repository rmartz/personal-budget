import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", () => ({
  getAdminDatabase: vi.fn(),
}));

import { getAdminDatabase } from "@/lib/firebase/admin";
import { monthBounds } from "@/lib/reconciliation/ledger-month-figures";

import { listLedgerMonthFigures } from "./ledger-figures";

describe("listLedgerMonthFigures — database reads", () => {
  it("reads the transactions subtree exactly once", async () => {
    const paths: string[] = [];
    const makeRef = (path: string) => ({
      child: (segment: string) => makeRef(`${path}/${segment}`),
      get: () => {
        paths.push(path);
        return Promise.resolve({ exists: () => false });
      },
    });
    vi.mocked(getAdminDatabase).mockReturnValue({
      ref: (path: string) => makeRef(path),
    } as never);

    await listLedgerMonthFigures("uid-1", monthBounds("2026-12")!);

    expect(
      paths.filter((p) => p === "users/uid-1/budgetLedgerTransactions"),
    ).toHaveLength(1);
  });
});
