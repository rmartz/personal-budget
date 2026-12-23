import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  HoldingDetailView,
  type HoldingDetailViewProps,
} from "@/components/investments/HoldingDetailView/HoldingDetailView";
import { HOLDING_DETAIL_VIEW_COPY as COPY } from "@/components/investments/HoldingDetailView/HoldingDetailView.copy";
import { formatCalendarDay } from "@/lib/dates";
import {
  makeHoldingValue,
  makeInvestmentTrade,
} from "@/lib/investment-trades/fixtures";
import { holdingHistory } from "@/lib/investment-trades/holding-history";
import { makeInvestmentAccount } from "@/lib/reconciliation/fixtures";

afterEach(cleanup);

const holding = makeInvestmentAccount();
const trade = makeInvestmentTrade({ amount: 500, date: "2026-12-10" });
const entry = makeHoldingValue({ date: "2026-12-01", value: 10000 });

function renderView(overrides: Partial<HoldingDetailViewProps> = {}) {
  const props: HoldingDetailViewProps = {
    currentValue: { amount: 10500, since: "2026-12-01" },
    history: holdingHistory(holding.id, [entry], [trade]),
    holding,
    onDeleteTrade: vi.fn(),
    onDeleteValue: vi.fn(),
    onEditTrade: vi.fn(),
    onRecordValue: vi.fn(),
    ...overrides,
  };
  render(<HoldingDetailView {...props} />);
  return props;
}

describe("HoldingDetailView", () => {
  it("marks an estimated current value", () => {
    renderView();
    expect(screen.getByText(COPY.estimatedMarker)).toBeDefined();
  });

  it("shows an entered current value unmarked", () => {
    renderView({ currentValue: { amount: 10420 } });
    expect(screen.queryByText(COPY.estimatedMarker)).toBeNull();
  });

  it("lists a trade with the value it leaves the holding at", () => {
    renderView();
    const row = screen
      .getByText(COPY.tradeBought({ amount: "$500.00" }))
      .closest("tr");
    expect(row?.textContent).toContain("$10,500.00");
  });

  it("edits the trade chosen", () => {
    const { onEditTrade } = renderView();
    fireEvent.click(
      screen.getByRole("button", {
        name: COPY.editTradeLabel({ date: formatCalendarDay(trade.date) }),
      }),
    );
    expect(onEditTrade).toHaveBeenCalledWith(trade);
  });

  it("deletes the value chosen", () => {
    const { onDeleteValue } = renderView();
    fireEvent.click(
      screen.getByRole("button", {
        name: COPY.deleteValueLabel({ date: formatCalendarDay(entry.date) }),
      }),
    );
    expect(onDeleteValue).toHaveBeenCalledWith(entry);
  });

  it("says when no holding has the page's ID", () => {
    renderView({ holding: undefined });
    expect(screen.getByText(COPY.notFoundTitle)).toBeDefined();
  });
});
