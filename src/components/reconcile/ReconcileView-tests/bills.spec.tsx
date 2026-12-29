import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RECONCILE_BILLS_VIEW_COPY } from "@/components/reconcile/ReconcileBillsView";
import { renderView } from "@/components/reconcile/ReconcileView-tests/fixtures";

afterEach(cleanup);

describe("ReconcileView — Bills", () => {
  it("shows the Bills section once an account has a window", () => {
    renderView({
      bills: {
        accountBills: [
          {
            accountId: "a1",
            accountName: "Checking",
            payments: [],
            window: { from: "2026-05-15", to: "2026-06-14" },
          },
        ],
        onAmountChange: vi.fn(),
        onFocusChange: vi.fn(),
        onLeave: vi.fn(),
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
