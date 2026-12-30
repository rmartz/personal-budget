import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RECONCILE_BILLS_VIEW_COPY } from "@/components/reconcile/ReconcileBillsView";
import { renderView } from "@/components/reconcile/ReconcileView-tests/fixtures";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";

afterEach(cleanup);

describe("ReconcileView — Bills", () => {
  it.each(["bills", "earlier", "upcoming"] as const)(
    "shows the Bills section with any Bill in %s",
    (list) => {
      const payment = { ...makeBillPayment(), accountId: "a1" };
      renderView({
        bills: {
          bills: [],
          earlier: [],
          onAmountChange: vi.fn(),
          onLeave: vi.fn(),
          onRetry: vi.fn(),
          upcoming: [],
          [list]: [
            {
              billId: payment.billId,
              isBillDeleted: false,
              ledgerName: payment.ledgerName,
              name: payment.name,
              payments: [payment],
            },
          ],
        },
      });
      expect(
        screen.getByRole("heading", {
          name: RECONCILE_BILLS_VIEW_COPY.heading,
        }),
      ).toBeDefined();
    },
  );

  it("leaves the Bills section out with no Bill payments", () => {
    renderView();
    expect(
      screen.queryByRole("heading", {
        name: RECONCILE_BILLS_VIEW_COPY.heading,
      }),
    ).toBeNull();
  });
});
