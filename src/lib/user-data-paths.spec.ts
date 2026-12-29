import { describe, expect, it } from "vitest";

import type { StoredUserData } from "@/lib/user-data";
import { ledgerTransactionsIn, withPathWrites } from "@/lib/user-data-paths";

const data = {
  budgetLedgerTransactions: { ledger: { a: { amount: 5 }, b: { amount: 6 } } },
} as unknown as StoredUserData;

describe("withPathWrites", () => {
  it("sets a value at a path", () => {
    const written = withPathWrites(data, {
      "budgetLedgerTransactions/ledger/a/amount": 9,
    });
    expect(written.budgetLedgerTransactions?.["ledger"]?.["a"]).toEqual({
      amount: 9,
    });
  });

  it("removes the entry at a path written null", () => {
    const written = withPathWrites(data, {
      "budgetLedgerTransactions/ledger/a": null,
    });
    expect(
      Object.keys(written.budgetLedgerTransactions?.["ledger"] ?? {}),
    ).toEqual(["b"]);
  });

  it("creates the objects on a path that has none", () => {
    const written = withPathWrites(
      {},
      {
        "budgetLedgerTransactions/other/c/amount": 1,
      },
    );
    expect(written.budgetLedgerTransactions?.["other"]?.["c"]).toEqual({
      amount: 1,
    });
  });

  it("leaves the data it was given as it was", () => {
    withPathWrites(data, { "budgetLedgerTransactions/ledger/a": null });
    expect(
      Object.keys(data.budgetLedgerTransactions?.["ledger"] ?? {}),
    ).toEqual(["a", "b"]);
  });
});

describe("ledgerTransactionsIn", () => {
  it("lists every key stored for the ledger", () => {
    expect([...ledgerTransactionsIn(data, "ledger").ids]).toEqual(["a", "b"]);
  });

  it("reads nothing for a ledger with no transactions", () => {
    expect(ledgerTransactionsIn(data, "none").transactions).toEqual([]);
  });
});
