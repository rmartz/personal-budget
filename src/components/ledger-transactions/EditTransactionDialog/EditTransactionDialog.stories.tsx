import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent } from "storybook/test";

import {
  EDIT_TRANSACTION_DIALOG_COPY,
  EditTransactionDialog,
} from "@/components/ledger-transactions/EditTransactionDialog";
import type { GoalPickerOption } from "@/components/ledger-transactions/GoalPickerField";
import { SPEND_OUTCOME_NOTE_COPY } from "@/components/spend-outcome/SpendOutcomeNote";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  makeSpendLedger,
  makeSpendTransaction,
} from "@/lib/ledgers/spend-outcome-tests/fixtures";

const budgets: GoalPickerOption[] = [
  { id: "food", name: "Eating Out", kind: "budget", createdAt: "2026-01-01" },
  { id: "fuel", name: "Fuel", kind: "budget", createdAt: "2026-01-01" },
];

const meta: Meta<typeof EditTransactionDialog> = {
  component: EditTransactionDialog,
  title: "Ledgers/EditTransactionDialog",
  args: {
    open: true,
    isSubmitting: false,
    onOpenChange: () => undefined,
    onSubmit: () => Promise.resolve(),
    initialDate: "2024-03-15",
    initialAmount: 42.5,
    initialDescription: "Coffee",
  },
};

export default meta;
type Story = StoryObj<typeof EditTransactionDialog>;

export const Default: Story = {};

export const WithNotes: Story = {
  args: {
    initialAmount: 400,
    initialDescription: "Airfare",
    initialNotes: "Lisbon, return. Booking ref QX4T7B",
  },
};

export const Deposit: Story = {
  args: {
    initialAmount: 1000,
    initialDescription: "Paycheck",
  },
};

export const Submitting: Story = {
  args: {
    isSubmitting: true,
  },
};

export const SubmitError: Story = {
  args: {
    onSubmit: () => Promise.reject(new Error("Firebase error")),
  },
};

/** An expense spent from a budget, which it can change or drop. */
export const SpentFromBudget: Story = {
  args: { budgets, initialBudgetId: "fuel" },
};

/** A deposit for one goal, which it can change, or put back to all goals. */
export const DepositForAGoal: Story = {
  args: {
    initialAmount: 500,
    initialDescription: "",
    defaultDescription: "Deposit",
    goals: [
      { id: "italy", name: "Italy", kind: "goal" },
      { id: "bike", name: "Bike", kind: "goal" },
    ],
    initialGoalId: "italy",
  },
};

export const DepositForAGoalLocked: Story = {
  args: {
    initialDate: "2026-03-10",
    initialAmount: 500,
    initialDescription: "Bonus",
    goals: [
      { id: "italy", name: "Italy", kind: "goal" },
      { id: "bike", name: "Bike", kind: "goal" },
    ],
    initialGoalId: "italy",
    earmarksFrozenThrough: "2026-03-15",
  },
};

/** A deposit marked one-off (#849), which it can unmark. */
export const OneOffDeposit: Story = {
  args: {
    initialAmount: 2000,
    initialDescription: "Year-end bonus",
    defaultDescription: "Deposit",
    offersOneOff: true,
    initialOneOff: true,
  },
};

/** A plain deposit, which can be marked one-off. */
export const DepositOfferingOneOff: Story = {
  args: {
    initialAmount: 1000,
    initialDescription: "Paycheck",
    defaultDescription: "Deposit",
    offersOneOff: true,
  },
};

/**
 * A $40.00 expense from Eating Out, on a ledger that without it holds $30.00
 * cash and $50.00 invested, with $20.00 left in Eating Out this month. Left as
 * it is, it says nothing; raise the amount to see what the edit does (#1250).
 */
export const WithSpendNotes: Story = {
  args: {
    budgetAvailable: { amounts: { food: 20, fuel: 0 }, month: "2026-12" },
    budgets,
    initialAmount: 40,
    initialBudgetId: "food",
    initialDate: "2026-12-10",
    initialDescription: "Dinner",
    ledgerSpend: makeSpendLedger(30, 50),
  },
};

/** The same expense raised to $100.00: over its Budget, and cash below zero. */
export const RaisedPastCash: Story = {
  args: WithSpendNotes.args,
  play: async () => {
    const amount = screen.getByLabelText(
      EDIT_TRANSACTION_DIALOG_COPY.amountLabel,
    );
    await userEvent.clear(amount);
    await userEvent.type(amount, "100");
    await expect(
      await screen.findByText(
        SPEND_OUTCOME_NOTE_COPY.belowZero({ amount: "$20.00" }),
      ),
    ).toBeDefined();
  },
};

const setAside = {
  ...makeSpendTransaction(
    BudgetLedgerTransactionType.Deposit,
    300,
    "2026-12-01",
  ),
  id: "set-aside",
};

/**
 * A $300.00 deposit whose Ledger has spent $220.00 of it (#1264). Left as
 * it is, it says nothing; lower it to see the warning.
 */
export const DepositWithCashCheck: Story = {
  args: {
    depositChange: {
      depositId: "set-aside",
      ledger: {
        ledger: {},
        posted: [
          setAside,
          makeSpendTransaction(
            BudgetLedgerTransactionType.Expense,
            220,
            "2026-12-10",
          ),
        ],
        postedThrough: "2026-12-28",
        scheduled: [],
      },
    },
    initialAmount: 300,
    initialDate: "2026-12-01",
    initialDescription: "Monthly set-aside",
  },
};

/** The same deposit lowered to $100.00: cash $120.00 below zero. */
export const DepositLoweredPastCash: Story = {
  args: DepositWithCashCheck.args,
  play: async () => {
    const amount = screen.getByLabelText(
      EDIT_TRANSACTION_DIALOG_COPY.amountLabel,
    );
    await userEvent.clear(amount);
    await userEvent.type(amount, "100");
    await expect(
      await screen.findByText(
        SPEND_OUTCOME_NOTE_COPY.belowZero({ amount: "$120.00" }),
      ),
    ).toBeDefined();
  },
};

/** A varying Bill's payment: its later payments take a new amount (#1291). */
export const BillPaymentFollows: Story = {
  args: {
    initialAmount: 60,
    initialDescription: "Phone",
    followsBillAmount: true,
  },
  play: async () => {
    const amount = screen.getByLabelText(
      EDIT_TRANSACTION_DIALOG_COPY.amountLabel,
    );
    await userEvent.clear(amount);
    await userEvent.type(amount, "72");
    await expect(
      await screen.findByText(EDIT_TRANSACTION_DIALOG_COPY.billFollowsNote),
    ).toBeDefined();
  },
};
