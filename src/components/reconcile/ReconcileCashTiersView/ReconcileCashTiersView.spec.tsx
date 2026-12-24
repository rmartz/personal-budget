import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { CARD_PAYMENT_COPY } from "@/components/credit-cards/copy";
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

describe("ReconcileCashTiersView — card payments", () => {
  function renderWithPayment(amount = 640) {
    render(
      <ReconcileCashTiersView
        accountBalances={{ checking: 3000 }}
        accountTargets={accountTargets}
        accounts={accounts}
        cardPayments={[
          {
            accountId: "thrift",
            accountName: "Thrift Checking",
            amount,
            cardId: "rewards",
            chosen: true,
            primaryKnown: false,
            dueDay: 15,
            name: "Rewards Card",
          },
        ]}
        tiers={tiers}
      />,
    );
    expand();
  }

  const paymentText = CARD_PAYMENT_COPY.statementPayment({
    amount: "$640.00",
    card: "Rewards Card",
    dueDay: 15,
  });

  it("lists a card's statement under the account that pays it", () => {
    renderWithPayment();
    expect(screen.getByText(paymentText).closest("tr")?.textContent).toContain(
      "Thrift Checking",
    );
  });

  it("lists it under no other account", () => {
    renderWithPayment();
    expect(screen.getAllByText(paymentText)).toHaveLength(1);
  });

  it("leaves out a card that owes nothing on its statement", () => {
    renderWithPayment(0);
    expect(
      screen.queryByText(
        CARD_PAYMENT_COPY.statementPayment({
          amount: "$0.00",
          card: "Rewards Card",
          dueDay: 15,
        }),
      ),
    ).toBeNull();
  });
});
