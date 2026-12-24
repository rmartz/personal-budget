import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ReconcileAccountTransfersView } from "@/components/reconcile/ReconcileAccountTransfersView";
import { RECONCILE_ACCOUNT_TRANSFERS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileAccountTransfersView/ReconcileAccountTransfersView.copy";

afterEach(cleanup);

const accounts = [
  { id: "checking", name: "Pursue Checking" },
  { id: "thrift", name: "Thrift Checking" },
  { id: "mm", name: "Money Market" },
];

describe("ReconcileAccountTransfersView", () => {
  it("names each transfer's accounts", () => {
    render(
      <ReconcileAccountTransfersView
        accounts={accounts}
        primaryAccountId="checking"
        transfers={[
          { amount: 500, fromAccountId: "thrift", toAccountId: "checking" },
        ]}
      />,
    );
    expect(
      screen.getByText(
        COPY.transfer({ from: "Thrift Checking", to: "Pursue Checking" }),
      ),
    ).toBeDefined();
  });

  it("says which account the transfers go through", () => {
    render(
      <ReconcileAccountTransfersView
        accounts={accounts}
        primaryAccountId="checking"
        primaryInferred={false}
        transfers={[
          { amount: 500, fromAccountId: "thrift", toAccountId: "checking" },
        ]}
      />,
    );
    expect(
      screen.getByText(COPY.hub({ account: "Pursue Checking" })),
    ).toBeDefined();
  });

  it("says Reconcile picked an inferred primary account (#1212)", () => {
    render(
      <ReconcileAccountTransfersView
        accounts={accounts}
        primaryAccountId="checking"
        primaryInferred
        transfers={[
          { amount: 500, fromAccountId: "thrift", toAccountId: "checking" },
        ]}
      />,
    );
    expect(
      screen.getByText(COPY.hubInferred({ account: "Pursue Checking" })),
    ).toBeDefined();
  });

  it("lists the trade on a line of its own", () => {
    render(
      <ReconcileAccountTransfersView
        accounts={accounts}
        primaryAccountId="checking"
        trade="buy"
        tradeAccountId="mm"
        tradeAmount={450}
        transfers={[]}
      />,
    );
    expect(
      screen.getByText(COPY.buyFrom({ account: "Money Market" })),
    ).toBeDefined();
  });

  it("names a deleted account as deleted", () => {
    render(
      <ReconcileAccountTransfersView
        accounts={accounts}
        primaryAccountId="checking"
        transfers={[
          { amount: 200, fromAccountId: "gone", toAccountId: "checking" },
        ]}
      />,
    );
    expect(
      screen.getByText(
        COPY.transfer({ from: COPY.deletedAccount, to: "Pursue Checking" }),
      ),
    ).toBeDefined();
  });

  it("says nothing needs to move when every account is on target", () => {
    render(
      <ReconcileAccountTransfersView
        accounts={accounts}
        primaryAccountId="checking"
        transfers={[]}
      />,
    );
    expect(screen.getByText(COPY.emptyState.none)).toBeDefined();
  });

  it("says nothing can move when an account is short", () => {
    render(
      <ReconcileAccountTransfersView
        accounts={accounts}
        belowTarget
        primaryAccountId="checking"
        transfers={[]}
      />,
    );
    expect(screen.getByText(COPY.nothingToMove.none)).toBeDefined();
  });

  it("lists the buy from each account it settles through", () => {
    render(
      <ReconcileAccountTransfersView
        accounts={accounts}
        primaryAccountId="checking"
        trade="buy"
        tradeAccountId="mm"
        tradeAmount={600}
        tradeSettlements={[
          { accountId: "thrift", amount: 200 },
          { accountId: "mm", amount: 400 },
        ]}
        transfers={[]}
      />,
    );
    const lines = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(lines).toEqual([
      `${COPY.buyFrom({ account: "Thrift Checking" })}$200.00`,
      `${COPY.buyFrom({ account: "Money Market" })}$400.00`,
    ]);
  });
});
