import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  HoldingDetailView,
  type HoldingDetailViewProps,
} from "@/components/investments/HoldingDetailView/HoldingDetailView";
import { HOLDING_DETAIL_VIEW_COPY as COPY } from "@/components/investments/HoldingDetailView/HoldingDetailView.copy";
import {
  HIDDEN_ON_TOUCH_SCREENS,
  SWIPE_REVEAL_COPY,
} from "@/components/swipe-reveal/SwipeReveal";
import { getSwipeAction } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/get-swipe-action";
import { stubSwipeActionsWidth } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/stub-actions-width";
import { formatCalendarDay } from "@/lib/dates";
import {
  makeHoldingValue,
  makeInvestmentTrade,
} from "@/lib/investment-trades/fixtures";
import { holdingHistory } from "@/lib/investment-trades/holding-history";
import { makeInvestmentAccount } from "@/lib/reconciliation/fixtures";

stubSwipeActionsWidth(160);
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

function rowOf(text: string) {
  const row = screen.getByText(text).closest("tr");
  if (row === null) throw new Error(`No row for ${text}`);
  return row;
}

const tradeText = COPY.tradeBought({ amount: "$500.00" });

describe("HoldingDetailView — swiping a history row", () => {
  it("swipes a trade to Edit", () => {
    const { onEditTrade } = renderView();
    fireEvent.click(
      getSwipeAction(SWIPE_REVEAL_COPY.editAction, rowOf(tradeText)),
    );
    expect(onEditTrade).toHaveBeenCalledWith(trade);
  });

  it("swipes a trade to Delete", () => {
    const { onDeleteTrade } = renderView();
    fireEvent.click(
      getSwipeAction(SWIPE_REVEAL_COPY.deleteAction, rowOf(tradeText)),
    );
    expect(onDeleteTrade).toHaveBeenCalledWith(trade);
  });

  it("swipes an entered value to Delete only, as it can't be edited", () => {
    const { onDeleteValue } = renderView();
    const row = rowOf(COPY.enteredValue);
    expect(() => getSwipeAction(SWIPE_REVEAL_COPY.editAction, row)).toThrow();
    fireEvent.click(getSwipeAction(SWIPE_REVEAL_COPY.deleteAction, row));
    expect(onDeleteValue).toHaveBeenCalledWith(entry);
  });

  it("has nothing to swipe to while a change is saving", () => {
    renderView({ isBusy: true });
    expect(() =>
      getSwipeAction(SWIPE_REVEAL_COPY.deleteAction, rowOf(tradeText)),
    ).toThrow();
  });

  it("hides the row's own buttons on touch screens, where it swipes", () => {
    renderView();
    const button = screen.getByRole("button", {
      name: COPY.deleteTradeLabel({ date: formatCalendarDay(trade.date) }),
    });
    expect(button.className).toContain(HIDDEN_ON_TOUCH_SCREENS);
  });
});
