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
        markedPaidBills={{ thrift: 1800 }}
      />,
    );
    expect(screen.getByText(HINT).closest("li")?.textContent).toContain(
      "Thrift Checking",
    );
  });

  it("says nothing while none is marked", () => {
    render(<ReconcileBalanceInputsView {...baseProps} accounts={accounts} />);
    expect(screen.queryByText(HINT)).toBeNull();
  });
});
