import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { LedgerDetailView } from "@/components/ledger-detail/LedgerDetailView";
import {
  ledgerDetailStoryArgs,
  mockBudget,
} from "@/components/ledger-detail/LedgerDetailView-stories/fixtures";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

const POSTED_THROUGH = "2026-12-29";

/** Name, amount, months between payments, next due day and set aside. */
const manyBills: FundedBudget[] = (
  [
    ["Rent", 1800, 1, "2027-01-01", 1800],
    ["Phone", 60, 1, "2027-01-02", 60],
    ["Internet", 75, 1, "2027-01-08", 75],
    ["Gym Membership", 35, 1, "2027-01-08", 35],
    ["Water", 90, 3, "2027-01-10", 90],
    ["Music Streaming", 10.99, 1, "2027-01-11", 10.99],
    ["Video Streaming", 15.99, 1, "2027-01-12", 15.99],
    ["Gas", 110, 1, "2027-01-15", 110],
    ["Student Loan", 240, 1, "2027-01-15", 200],
    ["Trash Pickup", 28, 3, "2027-01-18", 28],
    ["Electric Bill", 120, 1, "2027-01-20", 80],
    ["Renters Insurance", 18, 1, "2027-01-22", 18],
    ["Pet Insurance", 42, 1, "2027-01-24", 42],
    ["Cloud Storage", 2.99, 1, "2027-01-27", 2.99],
    ["Newspaper", 17, 1, "2027-02-01", 17],
    ["Car Insurance", 600, 6, "2027-03-03", 400],
    ["Dentist Plan", 85, 3, "2027-04-09", 0],
    ["Registration", 145, 12, "2027-05-14", 84],
    ["Password Manager", 36, 12, "2027-09-30", 9],
    ["Warehouse Club", 65, 12, "2027-12-03", 5],
  ] as const
).map(([name, amount, every, dueOn, setAside], index) => ({
  bill: { isFixed: true, nextDueOn: dueOn },
  cadence: { anchorOn: dueOn, every, unit: "month" },
  closedPeriods: [],
  fundedAmount: setAside,
  id: `bill-${String(index)}`,
  ledgerId: "ledger-1",
  name,
  owedAmount: 0,
  periodAmount: amount,
  // Between the two budgets below, whose order they share.
  priority: 4 + index,
  purchases: [],
  refills: true,
}));

/** A Ledger with many Bills beside its Budgets and Goals (#1346). */
const meta: Meta<typeof LedgerDetailView> = {
  title: "Ledgers/LedgerDetailView/Bills",
  component: LedgerDetailView,
  parameters: { layout: "fullscreen" },
  args: {
    ...ledgerDetailStoryArgs,
    bills: { accounts: [], cards: [], onAdd: fn(), onEdit: fn() },
    budgets: [
      mockBudget,
      ...manyBills,
      { ...mockBudget, id: "budget-2", name: "Fuel", priority: 30 },
    ],
    postedThrough: POSTED_THROUGH,
  },
};

export default meta;
type Story = StoryObj<typeof LedgerDetailView>;

export const BudgetsAndGoalsTab: Story = {};

export const BillsTab: Story = { args: { tab: "bills" } };

/** The Rent's payment is more cash than the Ledger has: its tab is marked. */
export const BillOverdraws: Story = {
  args: {
    ledger: {
      ...ledgerDetailStoryArgs.ledger,
      cashBalance: 1000,
      cashCap: undefined,
      goalsCount: 2,
      id: "ledger-1",
      investmentBalance: 0,
      name: "Everyday Spending",
    },
    transactions: [
      {
        amount: 1000,
        createdAt: new Date("2026-12-01T12:00:00.000Z"),
        date: "2026-12-01",
        description: "Paycheck",
        id: "deposit",
        ledgerId: "ledger-1",
        order: "V",
        type: BudgetLedgerTransactionType.Deposit,
      },
      {
        amount: 1800,
        billDueOn: "2027-01-01",
        createdAt: new Date("2026-12-02T12:00:00.000Z"),
        date: "2027-01-01",
        description: "Rent",
        goalId: "bill-0",
        id: "bill-0_2027-01-01",
        ledgerId: "ledger-1",
        order: "V",
        type: BudgetLedgerTransactionType.Expense,
      },
    ],
  },
};

/** Only Bills: it opens on them, and either kind can still be added. */
export const OnlyBills: Story = {
  args: { budgets: manyBills.slice(0, 5), savingsGoals: [] },
};

/** No Bills yet: the tab says so, beside Add bill. */
export const NoBills: Story = {
  args: { budgets: [mockBudget], tab: "bills" },
};
