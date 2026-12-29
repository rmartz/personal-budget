import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { ReconcileBillsView } from "@/components/reconcile/ReconcileBillsView";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";

const electric = {
  ...makeBillPayment({
    amount: 120,
    billId: "electric",
    date: "2027-01-20",
    estimated: true,
    id: "electric_2027-01-20",
    name: "Electric Bill",
  }),
  accountId: "pursue",
};
const phone = (date: string) => ({
  ...makeBillPayment({
    amount: 60,
    billId: "phone",
    date,
    id: `phone_${date}`,
    isFixed: true,
    ledgerName: "Household",
    name: "Phone",
  }),
  accountId: "pursue",
});
const rent = {
  ...makeBillPayment({ amount: 1800, date: "2027-02-01", isFixed: true }),
  accountId: "thrift",
};

const meta: Meta<typeof ReconcileBillsView> = {
  args: {
    accountBills: [
      {
        accountId: "pursue",
        accountName: "Pursue Checking",
        payments: [phone("2027-01-15"), electric, phone("2027-01-29")],
        window: { from: "2027-01-15", to: "2027-02-14" },
      },
      {
        accountId: "thrift",
        accountName: "Thrift Checking",
        payments: [rent],
        window: { from: "2027-01-28", to: "2027-02-27" },
      },
    ],
    onAmountChange: fn(),
    onFocusChange: fn(),
    onLeave: fn(),
    onRetry: fn(),
  },
  component: ReconcileBillsView,
  decorators: [
    (Story) => (
      <div className="max-w-md">
        <Story />
      </div>
    ),
  ],
  title: "Reconcile/ReconcileBillsView",
};

export default meta;
type Story = StoryObj<typeof ReconcileBillsView>;

export const TwoAccounts: Story = {};

export const NoBillsDue: Story = {
  args: {
    accountBills: [
      {
        accountId: "pursue",
        accountName: "Pursue Checking",
        payments: [],
        window: { from: "2027-01-15", to: "2027-02-14" },
      },
    ],
  },
};

export const Saving: Story = {
  args: {
    editedAmounts: { [electric.id]: 131.5 },
    saves: { [electric.id]: { edit: 1, state: "saving" } },
  },
};

export const SaveFailed: Story = {
  args: {
    editedAmounts: { [electric.id]: 131.5 },
    saves: { [electric.id]: { edit: 1, state: "failed" } },
  },
};
