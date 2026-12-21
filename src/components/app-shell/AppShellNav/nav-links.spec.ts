import { describe, expect, it } from "vitest";

import { toLedgerNavTarget } from "@/components/app-shell/AppShellNav/nav-links";

describe("toLedgerNavTarget", () => {
  it("waits while the user is still being signed in", () => {
    expect(
      toLedgerNavTarget({
        authLoading: true,
        ledgersFailed: false,
        ledgers: [],
        ledgersLoading: false,
      }),
    ).toEqual({ kind: "loading" });
  });

  it("waits while the ledgers load", () => {
    expect(
      toLedgerNavTarget({
        authLoading: false,
        ledgersFailed: false,
        ledgers: [],
        ledgersLoading: true,
      }),
    ).toEqual({ kind: "loading" });
  });

  it("falls back to the list once an attempt fails, while it retries", () => {
    expect(
      toLedgerNavTarget({
        authLoading: false,
        ledgersFailed: true,
        ledgers: [],
        ledgersLoading: true,
      }),
    ).toEqual({ kind: "list" });
  });

  it("goes straight to the only ledger", () => {
    expect(
      toLedgerNavTarget({
        authLoading: false,
        ledgersFailed: false,
        ledgers: [{ id: "only-ledger" }],
        ledgersLoading: false,
      }),
    ).toEqual({ kind: "single", ledgerId: "only-ledger" });
  });

  it("goes to the list for two ledgers", () => {
    expect(
      toLedgerNavTarget({
        authLoading: false,
        ledgersFailed: false,
        ledgers: [{ id: "first" }, { id: "second" }],
        ledgersLoading: false,
      }),
    ).toEqual({ kind: "list" });
  });

  it("goes to the list when no ledgers loaded", () => {
    expect(
      toLedgerNavTarget({
        authLoading: false,
        ledgersFailed: false,
        ledgers: [],
        ledgersLoading: false,
      }),
    ).toEqual({ kind: "list" });
  });
});
