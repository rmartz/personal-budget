import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { ReactNode } from "react";
import { expect } from "storybook/test";

import type { LedgerTransactionRowData } from "@/components/ledger-transactions/LedgerTransactionRow";
import { LedgerTransactionRow } from "@/components/ledger-transactions/LedgerTransactionRow";
import { CLOSED_SWIPE } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/closed-swipe";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

function makeRow(
  overrides: Partial<LedgerTransactionRowData> = {},
): LedgerTransactionRowData {
  return {
    id: "tx-1",
    ledgerId: "ledger-1",
    type: BudgetLedgerTransactionType.Expense,
    date: "2026-12-13",
    amount: 84.5,
    description: "Groceries at the corner market",
    createdAt: new Date("2026-12-13T12:00:00.000Z"),
    order: "V",
    runningBalance: 1215.5,
    isGoalTransfer: false,
    ...overrides,
  };
}

interface RowFrameProps {
  children: ReactNode;
  /** The card's width class: the row stacks in a narrow card (#1207). */
  width: string;
}

/** The row in a card that is a size container, as the history's table is. */
function RowFrame({ children, width }: RowFrameProps) {
  return (
    <div className={`@container rounded-xl border bg-card ${width}`}>
      <table className="w-full">
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

const meta: Meta<typeof LedgerTransactionRow> = {
  component: LedgerTransactionRow,
  title: "Ledgers/LedgerTransactionRow",
  args: {
    transaction: makeRow(),
    onDelete: () => undefined,
    onEdit: () => undefined,
    swipe: CLOSED_SWIPE,
  },
};

export default meta;
type Story = StoryObj<typeof LedgerTransactionRow>;

/** A wide card: date, type, description, amount and balance in their own columns. */
export const Wide: Story = {
  decorators: [
    (Story) => (
      <RowFrame width="w-[48rem]">
        <Story />
      </RowFrame>
    ),
  ],
  play: async ({ canvasElement }) => {
    const meta = canvasElement.querySelector("[data-narrow-meta]");
    await expect(meta?.checkVisibility()).toBe(false);
  },
};

/** A phone-width card: the date and type sit under the description, the balance under the amount. */
export const Narrow: Story = {
  decorators: [
    (Story) => (
      <RowFrame width="w-80">
        <Story />
      </RowFrame>
    ),
  ],
  play: async ({ canvasElement }) => {
    const meta = canvasElement.querySelector("[data-narrow-meta]");
    const balance = canvasElement.querySelector("[data-narrow-balance]");
    await expect([meta?.checkVisibility(), balance?.checkVisibility()]).toEqual(
      [true, true],
    );
  },
};

/** A scheduled deposit, narrow: its mark sits on the date line. */
export const NarrowScheduled: Story = {
  ...Narrow,
  args: {
    isScheduled: true,
    transaction: makeRow({
      type: BudgetLedgerTransactionType.Deposit,
      date: "2027-01-01",
      description: "January pay",
      amount: 2000,
    }),
  },
  play: undefined,
};

/** A $0 starting balance has no direction: its strip stays empty (#1427). */
export const NarrowEmptyStart: Story = {
  ...Narrow,
  args: {
    transaction: makeRow({
      type: BudgetLedgerTransactionType.Deposit,
      amount: 0,
      description: "Starting balance",
      kind: "startingBalance",
      runningBalance: 0,
    }),
  },
  play: undefined,
};

/** A negative balance under the amount is red, as in the Balance column. */
export const NarrowNegativeBalance: Story = {
  ...Narrow,
  args: { transaction: makeRow({ runningBalance: -40 }) },
  play: undefined,
};
