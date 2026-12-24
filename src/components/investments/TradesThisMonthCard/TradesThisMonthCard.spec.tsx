import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TradesThisMonthCard } from "@/components/investments/TradesThisMonthCard/TradesThisMonthCard";
import { TRADES_THIS_MONTH_CARD_COPY as COPY } from "@/components/investments/TradesThisMonthCard/TradesThisMonthCard.copy";
import {
  HIDDEN_ON_TOUCH_SCREENS,
  SWIPE_REVEAL_COPY,
} from "@/components/swipe-reveal/SwipeReveal";
import { getSwipeAction } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/get-swipe-action";
import type { InvestmentTrade } from "@/lib/firebase/schema/investment-trades";

afterEach(cleanup);

const sale: InvestmentTrade = {
  amount: 480,
  createdAt: new Date("2026-12-22T15:00:00.000Z"),
  date: "2026-12-22",
  holdingId: "bonds",
  id: "trade-1",
  kind: "sell",
};

const names = new Map([["bonds", "Bonds"]]);

describe("TradesThisMonthCard", () => {
  it("lists a trade with its holding and direction", () => {
    render(
      <TradesThisMonthCard
        holdingNames={names}
        onDelete={() => undefined}
        trades={[sale]}
      />,
    );
    expect(screen.getByText(COPY.sold({ holding: "Bonds" }))).toBeDefined();
  });

  it("names a trade of a deleted holding as such", () => {
    render(
      <TradesThisMonthCard
        holdingNames={new Map()}
        onDelete={() => undefined}
        trades={[{ ...sale, kind: "buy" }]}
      />,
    );
    expect(
      screen.getByText(COPY.bought({ holding: COPY.removedHolding })),
    ).toBeDefined();
  });

  it("deletes the trade asked for", () => {
    const onDelete = vi.fn();
    render(
      <TradesThisMonthCard
        holdingNames={names}
        onDelete={onDelete}
        trades={[sale]}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: COPY.deleteLabel({ trade: COPY.sold({ holding: "Bonds" }) }),
      }),
    );
    expect(onDelete).toHaveBeenCalledWith(sale);
  });

  it("says when nothing has been recorded", () => {
    render(
      <TradesThisMonthCard
        holdingNames={names}
        onDelete={() => undefined}
        trades={[]}
      />,
    );
    expect(screen.getByText(COPY.empty)).toBeDefined();
  });
});

describe("TradesThisMonthCard — row actions on touch screens", () => {
  it("hides the delete button on touch screens, which swipe instead", () => {
    render(
      <TradesThisMonthCard
        holdingNames={names}
        onDelete={() => undefined}
        trades={[sale]}
      />,
    );
    expect(
      screen.getByRole("button", {
        name: COPY.deleteLabel({ trade: COPY.sold({ holding: "Bonds" }) }),
      }).className,
    ).toContain(HIDDEN_ON_TOUCH_SCREENS);
  });

  it("deletes the trade from the swipe's Delete, and offers no Edit", () => {
    const onDelete = vi.fn();
    render(
      <TradesThisMonthCard
        holdingNames={names}
        onDelete={onDelete}
        trades={[sale]}
      />,
    );
    expect(screen.queryByText(SWIPE_REVEAL_COPY.editAction)).toBeNull();
    fireEvent.click(getSwipeAction(SWIPE_REVEAL_COPY.deleteAction));
    expect(onDelete).toHaveBeenCalledWith(sale);
  });
});
