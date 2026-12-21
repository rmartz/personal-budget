import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AppShellNavView } from "@/components/app-shell/AppShellNav/AppShellNav";
import type { LedgerNavTarget } from "@/components/app-shell/AppShellNav/nav-links";
import { APP_SHELL_COPY } from "@/components/app-shell/copy";

afterEach(cleanup);

const SINGLE: LedgerNavTarget = { kind: "single", ledgerId: "ledger-77" };

function renderNav(pathname: string, ledgerTarget: LedgerNavTarget) {
  render(
    <AppShellNavView pathname={pathname} ledgerTarget={ledgerTarget}>
      content
    </AppShellNavView>,
  );
}

function hrefsOf(name: string) {
  return screen
    .queryAllByRole("link", { name })
    .map((link) => link.getAttribute("href"));
}

describe("AppShellNavView — the ledgers item for one ledger", () => {
  it("reads Transactions and opens the ledger, on desktop and mobile", () => {
    renderNav("/reconcile", SINGLE);
    expect(hrefsOf(APP_SHELL_COPY.linkTransactions)).toEqual([
      "/ledgers/ledger-77",
      "/ledgers/ledger-77",
    ]);
  });

  it("offers no Ledgers link", () => {
    renderNav("/reconcile", SINGLE);
    expect(hrefsOf(APP_SHELL_COPY.linkLedgers)).toEqual([]);
  });

  it("is the current page on the ledger's page", () => {
    renderNav("/ledgers/ledger-77", SINGLE);
    const current = screen
      .getAllByRole("link", { name: APP_SHELL_COPY.linkTransactions })
      .map((link) => link.getAttribute("aria-current"));
    expect(current).toEqual(["page", "page"]);
  });

  it("is the current page on the Ledgers list its breadcrumb leads to", () => {
    renderNav("/ledgers", SINGLE);
    const current = screen
      .getAllByRole("link", { name: APP_SHELL_COPY.linkTransactions })
      .map((link) => link.getAttribute("aria-current"));
    expect(current).toEqual(["page", "page"]);
  });

  it("isn't the current page elsewhere", () => {
    renderNav("/goals", SINGLE);
    const current = screen
      .getAllByRole("link", { name: APP_SHELL_COPY.linkTransactions })
      .map((link) => link.getAttribute("aria-current"));
    expect(current).toEqual([null, null]);
  });
});

describe("AppShellNavView — the ledgers item for several ledgers", () => {
  it("reads Ledgers and opens the list", () => {
    renderNav("/reconcile", { kind: "list" });
    expect(hrefsOf(APP_SHELL_COPY.linkLedgers)).toEqual([
      "/ledgers",
      "/ledgers",
    ]);
  });

  it("offers no Transactions link", () => {
    renderNav("/reconcile", { kind: "list" });
    expect(hrefsOf(APP_SHELL_COPY.linkTransactions)).toEqual([]);
  });
});

describe("AppShellNavView — the ledgers item while ledgers load", () => {
  it("shows neither label as a link", () => {
    renderNav("/reconcile", { kind: "loading" });
    expect([
      ...hrefsOf(APP_SHELL_COPY.linkLedgers),
      ...hrefsOf(APP_SHELL_COPY.linkTransactions),
    ]).toEqual([]);
  });

  it("hides its placeholder from screen readers", () => {
    renderNav("/reconcile", { kind: "loading" });
    const desktopItems = screen.getAllByRole("listitem");
    expect(desktopItems.map((li) => li.textContent)).not.toContain(
      APP_SHELL_COPY.linkTransactions,
    );
  });

  it("keeps the other links", () => {
    renderNav("/reconcile", { kind: "loading" });
    expect(hrefsOf(APP_SHELL_COPY.linkGoals)).toEqual(["/goals", "/goals"]);
  });
});
