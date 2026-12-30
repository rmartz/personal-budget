import type { Meta, StoryObj } from "@storybook/nextjs-vite";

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
    heading: "Bills",
    holds: [
      {
        accountId: "pursue",
        accountName: "Pursue Checking",
        amount: 240,
        month: "2027-01",
      },
    ],
    rows: [
      phone("2027-01-05"),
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

/** A month closed before Bills were on Ledgers: one row a Bill, undated. */
export const BeforeLedgers: Story = {
  args: {
    heading: "Bill amounts",
    holds: [],
    rows: [
      { amount: 1750, estimated: false, id: "rent", name: "Rent" },
      { amount: 110, estimated: true, id: "electric", name: "Electric" },
    ],
  },
};
