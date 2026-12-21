import { describe, expect, it } from "vitest";

import { toNavState } from "@/components/app-shell/AppShellNav/nav-links";

/** Everything loaded, one ledger, no annuities: each test changes one thing. */
const LOADED = {
  annuitiesLoading: false,
  annuitiesWaitOver: false,
  authLoading: false,
  hasAnnuities: false,
  ledgers: [{ id: "only-ledger" }],
  ledgersFailed: false,
  ledgersLoading: false,
};

describe("toNavState", () => {
  it("waits while the user is still being signed in", () => {
    expect(toNavState({ ...LOADED, authLoading: true })).toEqual({
      kind: "loading",
    });
  });

  it("waits while the ledgers load", () => {
    expect(toNavState({ ...LOADED, ledgersLoading: true })).toEqual({
      kind: "loading",
    });
  });

  it("waits while the annuities load", () => {
    expect(toNavState({ ...LOADED, annuitiesLoading: true })).toEqual({
      kind: "loading",
    });
  });

  it("stops waiting for the annuities once the wait is over", () => {
    expect(
      toNavState({
        ...LOADED,
        annuitiesLoading: true,
        annuitiesWaitOver: true,
      }),
    ).toMatchObject({ hasAnnuities: false, kind: "ready" });
  });

  it("stops waiting for the annuities once the ledgers fail", () => {
    expect(
      toNavState({
        ...LOADED,
        annuitiesLoading: true,
        ledgers: [],
        ledgersFailed: true,
        ledgersLoading: true,
      }),
    ).toEqual({ hasAnnuities: false, kind: "ready", ledger: { kind: "list" } });
  });

  it("still waits for the ledgers once the annuities wait is over", () => {
    expect(
      toNavState({ ...LOADED, annuitiesWaitOver: true, ledgersLoading: true }),
    ).toEqual({ kind: "loading" });
  });

  it("falls back to the list once an attempt fails, while it retries", () => {
    expect(
      toNavState({
        ...LOADED,
        ledgers: [],
        ledgersFailed: true,
        ledgersLoading: true,
      }),
    ).toEqual({ hasAnnuities: false, kind: "ready", ledger: { kind: "list" } });
  });

  it("goes straight to the only ledger", () => {
    expect(toNavState(LOADED)).toEqual({
      hasAnnuities: false,
      kind: "ready",
      ledger: { kind: "single", ledgerId: "only-ledger" },
    });
  });

  it("goes to the list for two ledgers", () => {
    expect(
      toNavState({ ...LOADED, ledgers: [{ id: "first" }, { id: "second" }] }),
    ).toEqual({ hasAnnuities: false, kind: "ready", ledger: { kind: "list" } });
  });

  it("goes to the list when no ledgers loaded", () => {
    expect(toNavState({ ...LOADED, ledgers: [] })).toEqual({
      hasAnnuities: false,
      kind: "ready",
      ledger: { kind: "list" },
    });
  });

  it("carries whether the user has an annuity", () => {
    expect(toNavState({ ...LOADED, hasAnnuities: true })).toMatchObject({
      hasAnnuities: true,
    });
  });
});
