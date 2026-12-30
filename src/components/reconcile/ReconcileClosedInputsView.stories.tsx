import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ReconcileClosedInputsView } from "@/components/reconcile/ReconcileClosedInputsView";
import { makeReconciliationResult } from "@/lib/reconciliation/fixtures";
import { makeClosedMonth } from "@/lib/reconciliation/fixtures";

const meta: Meta<typeof ReconcileClosedInputsView> = {
  component: ReconcileClosedInputsView,
  title: "Reconcile/ReconcileClosedInputsView",
  decorators: [
    (Story) => (
      <div className="max-w-md">
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof ReconcileClosedInputsView>;

export const Default: Story = {
  args: { closed: makeClosedMonth() },
};

/** Closed since Bills are paid from Ledgers: each row is one payment. */
export const BillPayments: Story = {
  args: {
    closed: makeClosedMonth({
      expenses: [
        {
          amount: 1900,
          billId: "rent",
          dueOn: "2027-01-15",
          estimated: false,
          id: "rent_2027-01-15",
          ledgerId: "home",
          name: "Rent",
        },
        {
          amount: 120,
          billId: "electric",
          dueOn: "2027-01-20",
          estimated: true,
          id: "electric_2027-01-20",
          ledgerId: "home",
          name: "Electric",
        },
      ],
    }),
  },
};

export const NotAllEntered: Story = {
  args: {
    closed: makeClosedMonth({
      accounts: [
        { balance: 5000, id: "a1", name: "Checking" },
        { id: "a2", name: "Savings" },
      ],
      cards: [{ id: "card-a", name: "Rewards Card", totalBalance: 730 }],
      holdings: [{ estimated: false, id: "holding-a", name: "Index Fund" }],
    }),
  },
};

export const StatementOnly: Story = {
  args: {
    closed: makeClosedMonth({
      cards: [{ id: "card-a", name: "Rewards Card", statementBalance: 480 }],
    }),
  },
};

/** A holding with no balance entered closed at its estimate (#1080). */
export const EstimatedHolding: Story = {
  args: {
    closed: makeClosedMonth({
      holdings: [
        { balance: 7200, estimated: true, id: "holding-a", name: "Index Fund" },
      ],
    }),
  },
};

/** It also held part of a Bill due on the next month's 1st (#1360). */
export const BillsJustOutside: Story = {
  args: {
    closed: makeClosedMonth({
      nearbyExpenses: [
        {
          amount: 1900,
          billId: "rent",
          dueOn: "2027-02-01",
          estimated: false,
          id: "rent_2027-02-01",
          ledgerId: "home",
          name: "Rent",
        },
      ],
      outcome: {
        ...makeClosedMonth().outcome,
        result: makeReconciliationResult({
          nearbyBills: {
            held: [{ amount: 700, id: "rent_2027-02-01" }],
            stillToCome: 1200,
          },
        }),
      },
    }),
  },
};
