import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RECONCILE_BILLS_VIEW_COPY } from "@/components/reconcile/ReconcileBillsView";
import { renderView } from "@/components/reconcile/ReconcileView-tests/fixtures";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";

afterEach(cleanup);

describe("ReconcileView — Bills", () => {
  it("shows the Bills section with any Bill payment", () => {
    const payment = {
      ...makeBillPayment(),
      accountId: "a1",
      isBalanceOutdated: false,
      isPaid: false,
      isPaidByEntryDay: false,
    };
    renderView({
      bills: {
        bills: [
          {
            billId: payment.billId,
            isBillDeleted: false,
            ledgerName: payment.ledgerName,
            name: payment.name,
            payments: [payment],
          },
        ],
        onAmountChange: vi.fn(),
        onLeave: vi.fn(),
        onPaidChange: vi.fn(),
        onRetry: vi.fn(),
      },
    });
    expect(
      screen.getByRole("heading", { name: RECONCILE_BILLS_VIEW_COPY.heading }),
    ).toBeDefined();
  });

  it("leaves the Bills section out with no Bill payments", () => {
    renderView();
    expect(
      screen.queryByRole("heading", {
        name: RECONCILE_BILLS_VIEW_COPY.heading,
      }),
    ).toBeNull();
  });
});
