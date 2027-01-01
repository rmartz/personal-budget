import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { BillListItemView } from "@/components/bills/BillListItem";
import { CLOSED_SWIPE } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/closed-swipe";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

const bill: FundedBudget = {
  id: "insurance",
  ledgerId: "ledger-1",
  name: "Car Insurance",
  priority: 1,
  refills: true,
  cadence: { anchorOn: "2027-03-03", every: 6, unit: "month" },
  periodAmount: 600,
  bill: { isFixed: true, nextDueOn: "2027-03-03" },
  createdAt: "2027-01-01",
  closedPeriods: [],
  purchases: [],
  fundedAmount: 400,
  owedAmount: 0,
};

const meta = {
  title: "Bills/BillListItem",
  component: BillListItemView,
  decorators: [
    (Story, { parameters }) => (
      <table
        className={
          parameters["narrowCard"] === true
            ? "@container w-[22rem]"
            : parameters["fullCard"] === true
              ? "@container w-[62rem]"
              : "@container w-[52rem]"
        }
      >
        <tbody>
          <Story />
        </tbody>
      </table>
    ),
  ],
  args: {
    bill,
    facts: {
      collectingAmount: 100,
      editedUpcomingCount: 0,
      heldAmount: 400,
      heldBeforeAmount: 400,
      projectedFromAmount: 400,
      nextPayment: { amount: 600, dueOn: "2027-03-03", estimated: false },
      overdraws: false,
      paidThisMonthAmount: 0,
    },
    hintMonth: "2027-02",
    rank: 1,
    swipe: CLOSED_SWIPE,
    accounts: [],
    cards: [],
    deleteDialogOpen: false,
    editDialogOpen: false,
    onDeleteDialogOpenChange: fn(),
    onEditDialogOpenChange: fn(),
    onDeleteConfirm: fn(),
    onEdit: fn(() => Promise.resolve()),
  },
} satisfies Meta<typeof BillListItemView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OnPace: Story = {};

/** Short of its pace: it collects more until it is due, then steadies. */
export const CatchingUp: Story = {
  args: {
    facts: {
      collectingAmount: 100,
      editedUpcomingCount: 0,
      heldAmount: 120,
      heldBeforeAmount: 120,
      projectedFromAmount: 120,
      nextPayment: { amount: 600, dueOn: "2027-03-03", estimated: false },
      overdraws: false,
      paidThisMonthAmount: 0,
    },
  },
};

const monthlyBill: FundedBudget = {
  ...bill,
  name: "Rent",
  cadence: { anchorOn: "2027-02-01", every: 1, unit: "month" },
  periodAmount: 1800,
  bill: { isFixed: true, nextDueOn: "2027-02-01" },
};

const monthlyFacts = {
  ...meta.args.facts,
  collectingAmount: 0,
  heldAmount: 1800,
  heldBeforeAmount: 1800,
  nextPayment: { amount: 1800, dueOn: "2027-02-01", estimated: false },
  projectedFromAmount: 1800,
} as const;

/** Monthly at its usual amount: its payment says what it costs (#1434). */
export const Monthly: Story = {
  args: { bill: monthlyBill, facts: monthlyFacts },
};

export const MonthlyNarrowCard: Story = {
  args: Monthly.args,
  parameters: { narrowCard: true },
};

/** Its next payment was changed by hand, so the usual amount still shows. */
export const MonthlyNextPaymentEdited: Story = {
  args: {
    bill: monthlyBill,
    facts: {
      ...monthlyFacts,
      nextPayment: { amount: 1850, dueOn: "2027-02-01", estimated: false },
    },
  },
};

/** Set aside ahead of a first payment months away: its hint names a change. */
export const MonthlySetAsideAhead: Story = {
  args: {
    bill: {
      ...monthlyBill,
      cadence: { anchorOn: "2027-04-01", every: 1, unit: "month" },
      bill: { isFixed: true, nextDueOn: "2027-04-01" },
    },
    facts: {
      ...monthlyFacts,
      nextPayment: { amount: 1800, dueOn: "2027-04-01", estimated: false },
    },
  },
};

/** A long line, wrapping under the name. */
export const MonthlySetAsideAheadNarrowCard: Story = {
  args: MonthlySetAsideAhead.args,
  parameters: { narrowCard: true },
};

/** Behind: it makes that up within the month, so its usual amount stands. */
export const MonthlyBehind: Story = {
  args: {
    bill: monthlyBill,
    facts: { ...monthlyFacts, heldAmount: 0, projectedFromAmount: -900 },
  },
};

/** The card's full width on a desktop. */
export const Yearly: Story = {
  args: {
    bill: {
      ...bill,
      name: "Domain Name",
      cadence: { anchorOn: "2028-01-12", every: 12, unit: "month" },
      periodAmount: 60,
      bill: { isFixed: true, nextDueOn: "2028-01-12" },
    },
    facts: {
      ...meta.args.facts,
      collectingAmount: 5,
      heldAmount: 5,
      heldBeforeAmount: 5,
      nextPayment: { amount: 60, dueOn: "2028-01-12", estimated: false },
      projectedFromAmount: 5,
    },
  },
  parameters: { fullCard: true },
};

export const YearlyNarrowCard: Story = {
  args: Yearly.args,
  parameters: { narrowCard: true },
};

/** A long line, which wraps without squeezing the other columns. */
export const MonthlySetAsideAheadFullCard: Story = {
  args: MonthlySetAsideAhead.args,
  parameters: { fullCard: true },
};

/** Every 2 months, which has no name, so only the amount shows. */
export const UnnamedRepeat: Story = {
  args: {
    bill: {
      ...bill,
      cadence: { anchorOn: "2027-03-03", every: 2, unit: "month" },
    },
  },
};

/** The longest line, beside what it is collecting. */
export const CatchingUpNarrowCard: Story = {
  args: CatchingUp.args,
  parameters: { narrowCard: true },
};

/** A varying Bill every two weeks, whose next payment is an estimate. */
export const EveryTwoWeeks: Story = {
  args: {
    bill: {
      ...bill,
      name: "Phone",
      cadence: { anchorOn: "2027-01-08", every: 2, unit: "week" },
      periodAmount: 60,
      bill: { nextDueOn: "2027-02-05" },
    },
    facts: {
      collectingAmount: 100,
      editedUpcomingCount: 0,
      heldAmount: 60,
      heldBeforeAmount: 60,
      projectedFromAmount: 0,
      nextPayment: { amount: 60, dueOn: "2027-01-22", estimated: true },
      overdraws: false,
      paidThisMonthAmount: 0,
    },
  },
};

/** Its next payment would take the Ledger's cash below zero: amber. */
export const WouldOverdraw: Story = {
  args: {
    facts: {
      collectingAmount: 100,
      editedUpcomingCount: 0,
      heldAmount: 400,
      heldBeforeAmount: 400,
      projectedFromAmount: 400,
      nextPayment: { amount: 600, dueOn: "2027-03-03", estimated: false },
      overdraws: true,
      paidThisMonthAmount: 0,
    },
  },
};

export const Deleting: Story = { args: { deleteDialogOpen: true } };

export const NarrowCard: Story = { parameters: { narrowCard: true } };
