import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import type { LedgerTransactionRowData } from "@/components/ledger-transactions/LedgerTransactionRow";
import { LedgerTransactionRow } from "@/components/ledger-transactions/LedgerTransactionRow";
import { ACTIONS_CELL_BG } from "@/components/ledger-transactions/narrow-table";
import {
  MONEY_TONE_ROW,
  MONEY_TONE_TEXT,
} from "@/components/money-tone/money-tone";
import {
  HIDDEN_ON_TOUCH_SCREENS,
  SWIPE_REVEAL_COPY,
} from "@/components/swipe-reveal/SwipeReveal";
import { CLOSED_SWIPE } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/closed-swipe";
import { getSwipeAction } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/get-swipe-action";
import { stubSwipeActionsWidth } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/stub-actions-width";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

stubSwipeActionsWidth(160);
afterEach(cleanup);

function makeRow(
  overrides: Partial<LedgerTransactionRowData> = {},
): LedgerTransactionRowData {
  return {
    id: "tx-1",
    ledgerId: "ledger-1",
    type: BudgetLedgerTransactionType.Deposit,
    date: "2026-12-13",
    amount: 250,
    description: "Paycheck",
    createdAt: new Date("2026-12-13T12:00:00.000Z"),
    order: "V",
    runningBalance: 900,
    isGoalTransfer: false,
    ...overrides,
  };
}

function renderRow(
  transaction: LedgerTransactionRowData,
  { isScheduled = false } = {},
) {
  render(
    <table>
      <tbody>
        <LedgerTransactionRow
          swipe={CLOSED_SWIPE}
          transaction={transaction}
          isScheduled={isScheduled}
          onDelete={() => undefined}
        />
      </tbody>
    </table>,
  );
}

/** The line under the description that a narrow card shows (#1207). */
const narrowMeta = () => document.querySelector("[data-narrow-meta]");

describe("LedgerTransactionRow — narrow card (#1207)", () => {
  it("names a deposit on the line under its description", () => {
    renderRow(makeRow());
    expect(narrowMeta()?.textContent).toContain(
      LEDGER_TRANSACTION_LIST_COPY.typeDeposit,
    );
  });

  it("names a move to investments on the line under its description", () => {
    renderRow(makeRow({ investedChange: 300, kind: "investmentMove" }));
    expect(narrowMeta()?.textContent).toContain(
      LEDGER_TRANSACTION_LIST_COPY.typeMoveToInvestments,
    );
  });

  it("marks a scheduled transaction on the line under its description", () => {
    renderRow(makeRow(), { isScheduled: true });
    expect(screen.getByTestId("scheduled-badge-narrow").textContent).toBe(
      LEDGER_TRANSACTION_LIST_COPY.scheduledBadge,
    );
  });

  it("leaves an unscheduled transaction unmarked under its description", () => {
    renderRow(makeRow());
    expect(screen.queryByTestId("scheduled-badge-narrow")).toBeNull();
  });

  it("shows the running balance under the amount", () => {
    renderRow(makeRow({ runningBalance: 1234.5 }));
    expect(document.querySelector("[data-narrow-balance]")?.textContent).toBe(
      "$1,234.50",
    );
  });

  it("leaves a positive balance under the amount uncoloured", () => {
    renderRow(makeRow());
    expect(
      document.querySelector("[data-narrow-balance]")?.className,
    ).not.toContain("text-destructive");
  });
});

describe("LedgerTransactionRow — actions cell background", () => {
  /** The row's actions cell, pinned to the card's right edge. */
  const actionsCell = () =>
    document.querySelector("[data-transaction-actions-cell]");

  it("tints a starting balance's actions cell like its row", () => {
    renderRow(makeRow({ kind: "startingBalance" }));
    expect(actionsCell()?.className).toContain(ACTIONS_CELL_BG.startingBalance);
  });

  it("gives a transaction's actions cell its row's own colour", () => {
    renderRow(makeRow());
    expect(actionsCell()?.className).toContain(ACTIONS_CELL_BG.row);
  });
});

describe("LedgerTransactionRow — direction icon (#1427)", () => {
  const directionCell = () =>
    document.querySelector("td[data-transaction-direction]");
  const iconClass = () =>
    directionCell()?.querySelector("svg")?.getAttribute("class");

  it("shows money going into the box on a deposit", () => {
    renderRow(makeRow());
    expect(iconClass()).toContain("lucide-money-in");
  });

  it("shows money coming out of the box on an expense", () => {
    renderRow(makeRow({ type: BudgetLedgerTransactionType.Expense }));
    expect(iconClass()).toContain("lucide-money-out");
  });

  it("shows a scheduled transaction's direction", () => {
    renderRow(makeRow({ type: BudgetLedgerTransactionType.Expense }), {
      isScheduled: true,
    });
    expect(iconClass()).toContain("lucide-money-out");
  });

  it("shows a neutral icon on an investment move", () => {
    renderRow(
      makeRow({ amount: 0, investedChange: 300, kind: "investmentMove" }),
    );
    expect(iconClass()).toContain("lucide-arrow-right-left");
  });

  it.each([
    { row: makeRow(), tone: "in" },
    {
      row: makeRow({ type: BudgetLedgerTransactionType.Expense }),
      tone: "out",
    },
  ] as const)("colours the icon of money $tone", ({ row, tone }) => {
    renderRow(row);
    expect(directionCell()?.className).toContain(MONEY_TONE_TEXT[tone]);
  });

  it.each([
    { row: makeRow(), tone: "in" },
    {
      row: makeRow({ type: BudgetLedgerTransactionType.Expense }),
      tone: "out",
    },
  ] as const)("tints the row of money $tone", ({ row, tone }) => {
    renderRow(row);
    expect(directionCell()?.closest("tr")?.className).toContain(
      MONEY_TONE_ROW[tone],
    );
  });

  it("leaves a transfer's row untinted", () => {
    renderRow(makeRow({ transferId: "transfer-1" }));
    expect(directionCell()?.closest("tr")?.className).not.toContain(
      "--row-color",
    );
  });

  it("keeps an empty strip on a $0 starting balance", () => {
    renderRow(makeRow({ amount: 0, kind: "startingBalance" }));
    expect(directionCell()?.childElementCount).toBe(0);
  });

  it("is hidden from screen readers, which hear the type and amount", () => {
    renderRow(makeRow());
    expect(directionCell()?.getAttribute("aria-hidden")).toBe("true");
  });
});

const groceries: LedgerTransactionRowData = {
  id: "tx-1",
  ledgerId: "ledger-1",
  type: BudgetLedgerTransactionType.Expense,
  date: "2026-12-13",
  amount: 40,
  description: "Groceries",
  createdAt: new Date("2026-12-13T12:00:00.000Z"),
  order: "V",
  runningBalance: 900,
  isGoalTransfer: false,
};

function renderSwipeRow(
  tx: LedgerTransactionRowData = groceries,
  { onEdit = vi.fn(), onDelete = vi.fn() } = {},
) {
  render(
    <table>
      <tbody>
        <LedgerTransactionRow
          swipe={CLOSED_SWIPE}
          transaction={tx}
          onDelete={onDelete}
          onEdit={onEdit}
        />
      </tbody>
    </table>,
  );
  return { onDelete, onEdit };
}

const swipeActions = () => document.querySelector("[data-swipe-actions]");

describe("LedgerTransactionRow — on a touch screen", () => {
  it("swipes to Edit", () => {
    const { onEdit } = renderSwipeRow();
    fireEvent.click(getSwipeAction(SWIPE_REVEAL_COPY.editAction));
    expect(onEdit).toHaveBeenCalledWith(groceries);
  });

  it("swipes to Delete", () => {
    const { onDelete } = renderSwipeRow();
    fireEvent.click(getSwipeAction(SWIPE_REVEAL_COPY.deleteAction));
    expect(onDelete).toHaveBeenCalledWith(groceries);
  });

  it("swipes to Skip on a Bill's payment (#1291)", () => {
    const payment = {
      ...groceries,
      billDueOn: "2026-12-13",
      goalLink: { goalId: "phone", goalName: "Phone", isGoalDeleted: false },
    };
    const { onDelete } = renderSwipeRow(payment);
    fireEvent.click(
      getSwipeAction(LEDGER_TRANSACTION_LIST_COPY.skipBillPaymentButton),
    );
    expect(onDelete).toHaveBeenCalledWith(payment);
  });

  it("swipes to Delete only where it can't be edited", () => {
    render(
      <table>
        <tbody>
          <LedgerTransactionRow
            swipe={CLOSED_SWIPE}
            transaction={groceries}
            onDelete={vi.fn()}
          />
        </tbody>
      </table>,
    );
    expect(swipeActions()?.textContent).toBe(SWIPE_REVEAL_COPY.deleteAction);
  });

  it("has nothing to swipe to on a starting balance, which is read-only", () => {
    renderSwipeRow({ ...groceries, kind: "startingBalance" });
    expect(swipeActions()?.textContent).toBe("");
  });

  it("has nothing to swipe to on a goal transfer, which is read-only", () => {
    renderSwipeRow({ ...groceries, isGoalTransfer: true });
    expect(swipeActions()?.textContent).toBe("");
  });

  it("hides its own Edit and Delete buttons, keeping them for the keyboard", () => {
    renderSwipeRow();
    for (const name of [
      LEDGER_TRANSACTION_LIST_COPY.editAriaLabel({ description: "Groceries" }),
      LEDGER_TRANSACTION_LIST_COPY.deleteAriaLabel({
        description: "Groceries",
      }),
    ]) {
      expect(screen.getByRole("button", { name }).className).toContain(
        HIDDEN_ON_TOUCH_SCREENS,
      );
    }
  });
});
