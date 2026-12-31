import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  RECONCILE_BALANCE_INPUTS_COPY as COPY,
  ReconcileBalanceInputsView,
} from "@/components/reconcile/ReconcileBalanceInputsView";
import {
  baseProps,
  makeAccount,
} from "@/components/reconcile/ReconcileBalanceInputsView/ReconcileBalanceInputsView-tests/fixtures";

afterEach(cleanup);

const accounts = [
  makeAccount({ id: "pursue", name: "Pursue Checking" }),
  makeAccount({ id: "thrift", name: "Thrift Checking" }),
];

const HINT = COPY.paidBillsHint({ amount: "$1,800.00" });

describe("ReconcileBalanceInputsView — Bills only a mark counts as paid (#1352)", () => {
  it("says which balance the paid Bills must be out of", () => {
    render(
      <ReconcileBalanceInputsView
        {...baseProps}
        accounts={accounts}
        markedPaidBills={{
          thrift: { amount: 1800, isBalanceOutdated: false },
        }}
      />,
    );
    expect(screen.getByText(HINT).closest("li")?.textContent).toContain(
      "Thrift Checking",
    );
  });

  it("says a balance from before a Bill was marked paid is out of date (#1384)", () => {
    render(
      <ReconcileBalanceInputsView
        {...baseProps}
        accountBalances={{ thrift: 5000 }}
        accounts={accounts}
        markedPaidBills={{
          thrift: { amount: 1800, isBalanceOutdated: true },
        }}
      />,
    );
    expect(
      screen.getByRole("textbox", {
        description: (text) =>
          text.includes(COPY.outdatedHint({ amount: "$1,800.00" })),
        name: COPY.accountBalanceAriaLabel({ name: "Thrift Checking" }),
      }),
    ).toBeDefined();
    expect(
      screen.getByText(COPY.outdatedHint({ amount: "$1,800.00" })).className,
    ).toContain("text-amber-700");
  });

  it("calls no balance out of date before one is entered (#1384)", () => {
    render(
      <ReconcileBalanceInputsView
        {...baseProps}
        accountBalances={{}}
        accounts={accounts}
        markedPaidBills={{
          thrift: { amount: 1800, isBalanceOutdated: true },
        }}
      />,
    );
    expect(screen.getByText(HINT).className).not.toContain("amber");
  });

  it("says nothing while none is marked", () => {
    render(<ReconcileBalanceInputsView {...baseProps} accounts={accounts} />);
    expect(screen.queryByText(HINT)).toBeNull();
  });
});
