import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ReconcileCashTiersView } from "@/components/reconcile/ReconcileCashTiersView";
import { RECONCILE_CASH_TIERS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileCashTiersView/ReconcileCashTiersView.copy";
import { RECONCILE_RESULTS_VIEW_COPY as RESULTS_COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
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

function renderTiers(withTargets: boolean) {
  render(
    <ReconcileCashTiersView
      accountBalances={{ checking: 3000 }}
      accountTargets={withTargets ? accountTargets : undefined}
      accounts={accounts}
      primaryAccountId="checking"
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

  it("shows a missing balance as a dash", () => {
    renderTiers(true);
    expand();
    expect(screen.getByText(COPY.noBalance)).toBeDefined();
  });

  it("marks the primary account", () => {
    renderTiers(true);
    expand();
    expect(screen.getByText(COPY.primary)).toBeDefined();
  });

  it("names a tier with no accounts that a target includes", () => {
    render(
      <ReconcileCashTiersView
        accountBalances={{}}
        accounts={accounts}
        tiers={[
          {
            current: 3200,
            includes: [RESULTS_COPY.longTerm],
            label: "Everyday",
            target: 4810,
            tier: ShortTerm,
          },
        ]}
      />,
    );
    expect(
      screen.getByText(COPY.includesTier({ tier: RESULTS_COPY.longTerm })),
    ).toBeDefined();
  });

  it("names two tiers with no accounts in one sentence", () => {
    render(
      <ReconcileCashTiersView
        accountBalances={{}}
        accounts={accounts}
        tiers={[
          {
            current: 3200,
            includes: [RESULTS_COPY.reserve, RESULTS_COPY.longTerm],
            label: "Everyday",
            target: 4810,
            tier: ShortTerm,
          },
        ]}
      />,
    );
    expect(
      screen.getByText(
        COPY.includesTiers({
          first: RESULTS_COPY.reserve,
          second: RESULTS_COPY.longTerm,
        }),
      ),
    ).toBeDefined();
  });

  it("doesn't expand a month closed before account targets", () => {
    renderTiers(false);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
