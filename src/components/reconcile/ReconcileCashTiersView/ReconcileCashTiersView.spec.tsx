import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ReconcileCashTiersView } from "@/components/reconcile/ReconcileCashTiersView";
import { RECONCILE_CASH_TIERS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileCashTiersView/ReconcileCashTiersView.copy";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

afterEach(cleanup);

const { ShortTerm } = ReconciliationAccountTier;

const tiers = [
  { current: 3200, label: "Everyday", target: 4810, tier: ShortTerm },
];
const accounts = [
  { id: "checking", name: "Pursue Checking" },
  { id: "thrift", name: "Thrift Checking" },
];
const accountTargets = [
  {
    accountId: "checking",
    float: 2500,
    holds: 0,
    pays: 1400,
    target: 3900,
    tier: ShortTerm,
  },
  {
    accountId: "thrift",
    float: 500,
    holds: 0,
    pays: 0,
    target: 910,
    tier: ShortTerm,
  },
];

function renderTiers(withTargets: boolean, primaryInferred?: boolean) {
  render(
    <ReconcileCashTiersView
      accountBalances={{ checking: 3000 }}
      accountTargets={withTargets ? accountTargets : undefined}
      accounts={accounts}
      primaryAccountId="checking"
      {...(primaryInferred !== undefined ? { primaryInferred } : {})}
      tiers={tiers}
    />,
  );
}

function expand() {
  fireEvent.click(screen.getByRole("button", { name: /Everyday/ }));
}

describe("ReconcileCashTiersView", () => {
  it("starts with each tier collapsed", () => {
    renderTiers(true);
    expect(screen.queryByText("Thrift Checking")).toBeNull();
  });

  it("lists a tier's accounts when it is expanded", () => {
    renderTiers(true);
    expand();
    expect(screen.getByText("Thrift Checking")).toBeDefined();
  });

  it("lists a tier's accounts oldest first, whatever order the targets come in", () => {
    render(
      <ReconcileCashTiersView
        accountBalances={{}}
        accountTargets={accountTargets.toReversed()}
        accounts={accounts}
        tiers={tiers}
      />,
    );
    expand();
    const names = accounts.map((a) => a.name);
    const rows = screen
      .getAllByRole("row")
      .map((row) => names.find((name) => row.textContent.includes(name)))
      .filter((name) => name !== undefined);
    expect(rows).toEqual(["Pursue Checking", "Thrift Checking"]);
  });

  it("shows a missing balance as a dash", () => {
    renderTiers(true);
    expand();
    expect(screen.getByText(COPY.noBalance)).toBeDefined();
  });

  it("marks the chosen primary account", () => {
    renderTiers(true, false);
    expand();
    expect(screen.getByText(COPY.primary)).toBeDefined();
  });

  it("says Reconcile picked an inferred primary account (#1212)", () => {
    renderTiers(true, true);
    expand();
    expect(screen.getByText(COPY.primaryInferred)).toBeDefined();
  });

  it("reads a month closed before the flag as inferred", () => {
    renderTiers(true);
    expand();
    expect(screen.getByText(COPY.primaryInferred)).toBeDefined();
  });

  it("doesn't expand a month closed before account targets", () => {
    renderTiers(false);
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("ReconcileCashTiersView — what an Everyday account pays (#1352)", () => {
  function renderWithTotals(tier = ShortTerm) {
    render(
      <ReconcileCashTiersView
        accountTargets={accountTargets.map((t) => ({ ...t, tier }))}
        accountBalances={{ checking: 3000 }}
        accounts={accounts}
        billTotals={{ checking: 1920, thrift: 0 }}
        cardTotals={{ thrift: 640 }}
        reserveTotals={{ checking: 0, thrift: 210 }}
        tiers={tiers.map((t) => ({ ...t, tier }))}
      />,
    );
    expand();
  }
  const rowOf = (text: string) =>
    screen.getByText(text).closest("tr")?.textContent;

  it("sums the Bills held under the account that pays them", () => {
    renderWithTotals();
    expect(rowOf(COPY.bills({ amount: "$1,920.00" }))).toContain(
      "Pursue Checking",
    );
  });

  it("sums the card statements under the account that pays them", () => {
    renderWithTotals();
    expect(rowOf(COPY.creditCards({ amount: "$640.00" }))).toContain(
      "Thrift Checking",
    );
  });

  it("leaves out a sum of $0", () => {
    renderWithTotals();
    expect(screen.queryByText(COPY.bills({ amount: "$0.00" }))).toBeNull();
  });

  it.each([ShortTerm, ReconciliationAccountTier.Reserve])(
    "sums the pending charges under the %s account that holds them (#1422)",
    (tier) => {
      renderWithTotals(tier);
      expect(rowOf(COPY.creditCardReserve({ amount: "$210.00" }))).toContain(
        "Thrift Checking",
      );
    },
  );

  it("leaves out a reserve of $0", () => {
    renderWithTotals();
    expect(
      screen.queryByText(COPY.creditCardReserve({ amount: "$0.00" })),
    ).toBeNull();
  });

  it("shows no Bills under another tier's account", () => {
    renderWithTotals(ReconciliationAccountTier.Reserve);
    expect(screen.queryByText(COPY.bills({ amount: "$1,920.00" }))).toBeNull();
  });
});
