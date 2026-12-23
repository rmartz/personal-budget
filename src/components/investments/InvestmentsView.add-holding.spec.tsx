import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  INVESTMENTS_VIEW_COPY,
  TARGET_ALLOCATION_COPY,
} from "@/components/investments/copy";
import {
  InvestmentsView,
  type InvestmentsViewProps,
} from "@/components/investments/InvestmentsView";
import { buttonVariants } from "@/components/ui/button";
import { Posture } from "@/lib/firebase/schema/investments";
import {
  makeInvestmentAccount,
  makeInvestmentsSummary,
  makeLedgerMonthFigures,
} from "@/lib/reconciliation/fixtures";
import { cn } from "@/lib/utils";

afterEach(cleanup);

function renderView(overrides: Partial<InvestmentsViewProps> = {}) {
  const props: InvestmentsViewProps = {
    accounts: [makeInvestmentAccount()],
    isLoading: false,
    ledgerFigures: [makeLedgerMonthFigures()],
    onAddHolding: vi.fn(),
    onRecordTrades: vi.fn(),
    onDeleteHolding: vi.fn(),
    onDeleteTrade: vi.fn(),
    onEditHolding: vi.fn(),
    onPostureChange: vi.fn(),
    onUpdateHoldingValue: vi.fn(),
    posture: Posture.Balanced,
    summary: makeInvestmentsSummary(),
    tradesThisMonth: [],
    ...overrides,
  };
  render(<InvestmentsView {...props} />);
  return props;
}

function addHoldingButton() {
  return screen.getByRole("button", { name: TARGET_ALLOCATION_COPY.addButton });
}

describe("InvestmentsView — Add holding", () => {
  it("sits in the page title's row (#1079)", () => {
    renderView();
    const title = screen.getByRole("heading", {
      level: 1,
      name: INVESTMENTS_VIEW_COPY.title,
    });
    expect(addHoldingButton().closest("div")?.parentElement).toBe(
      title.parentElement?.parentElement,
    );
  });

  it("opens the add dialog", () => {
    const { onAddHolding } = renderView();
    fireEvent.click(addHoldingButton());
    expect(onAddHolding).toHaveBeenCalledOnce();
  });

  it("is the filled next step while there are no holdings", () => {
    renderView({ accounts: [] });
    expect(addHoldingButton().className).toBe(
      cn(buttonVariants({ size: "sm" })),
    );
  });

  it("is left out when the page failed to load", () => {
    renderView({ loadFailed: true });
    expect(
      screen.queryByRole("button", { name: TARGET_ALLOCATION_COPY.addButton }),
    ).toBeNull();
  });
});
