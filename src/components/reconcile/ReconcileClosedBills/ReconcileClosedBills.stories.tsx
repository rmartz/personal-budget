import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { RECONCILE_BILLS_VIEW_COPY } from "@/components/reconcile/ReconcileBillsView";
import { ReconcileClosedBills } from "@/components/reconcile/ReconcileClosedBills";

const phone = (dueOn: string) => ({
  amount: 60,
  billId: "phone",
  dueOn,
  estimated: false,
  id: `phone_${dueOn}`,
  ledgerId: "household",
  name: "Phone",
});

const meta: Meta<typeof ReconcileClosedBills> = {
  args: {
    heading: "Bills and Subscriptions",
    rows: [
      { ...phone("2027-01-05"), paid: true },
      phone("2027-01-19"),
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
  },
  component: ReconcileClosedBills,
  decorators: [
    (Story) => (
      <div className="max-w-md">
        <Story />
      </div>
    ),
  ],
  title: "Reconcile/ReconcileClosedBills",
};

export default meta;
type Story = StoryObj<typeof ReconcileClosedBills>;

export const Default: Story = {};

/** Paid, but still held as its Account's balance wasn't updated (#1384). */
export const PaidButHeld: Story = {
  args: { rows: [{ ...phone("2027-01-05"), held: true, paid: true }] },
};

/** A month closed before Bills were on Ledgers: one row a Bill, undated. */
export const BeforeLedgers: Story = {
  args: {
    heading: "Bill amounts",
    rows: [
      { amount: 1750, estimated: false, id: "rent", name: "Rent" },
      { amount: 110, estimated: true, id: "electric", name: "Electric" },
    ],
  },
};

/** A Bill due just after the month, which it held only part of (#1360). */
export const HeldInPart: Story = {
  args: {
    heading: RECONCILE_BILLS_VIEW_COPY.nearbyHeading,
    held: {
      [phone("2027-02-01").id]: { amount: 25, id: phone("2027-02-01").id },
    },
    rows: [phone("2027-02-01")],
  },
};
