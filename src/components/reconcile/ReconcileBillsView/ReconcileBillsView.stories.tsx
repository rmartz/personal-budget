import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { ReconcileBillsView } from "@/components/reconcile/ReconcileBillsView";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import type { MonthBill } from "@/lib/reconciliation/month-bills";

interface SampleBill {
  accountName?: string;
  amount: number;
  /** The days it is due; one before the 15th has its actual amount. */
  dates: string[];
  isFixed?: boolean;
  ledgerName?: string;
  name: string;
}

function sampleBill({
  accountName,
  amount,
  dates,
  isFixed = false,
  ledgerName = "Home",
  name,
}: SampleBill): MonthBill {
  return {
    ...(accountName !== undefined ? { accountName } : {}),
    billId: name,
    isBillDeleted: false,
    ledgerName,
    name,
    payments: dates.map((date) => {
      const isEntered = date < "2026-12-15";
      return {
        ...makeBillPayment({
          amount,
          billId: name,
          date,
          estimated: !isFixed && !isEntered,
          id: `${name}_${date}`,
          isFixed,
          ledgerName,
          name,
        }),
        accountId: "pursue",
      };
    }),
  };
}

const meta: Meta<typeof ReconcileBillsView> = {
  args: {
    bills: [
      sampleBill({
        accountName: "Thrift Checking",
        amount: 1800,
        dates: ["2026-12-01"],
        isFixed: true,
        name: "Rent",
      }),
      sampleBill({
        amount: 60,
        dates: ["2026-12-01", "2026-12-15", "2026-12-29"],
        isFixed: true,
        ledgerName: "Household",
        name: "Phone",
      }),
      sampleBill({
        amount: 40,
        dates: ["2026-12-09", "2026-12-16", "2026-12-23", "2026-12-30"],
        ledgerName: "Household",
        name: "Cleaning",
      }),
      sampleBill({
        amount: 120,
        dates: ["2026-12-20"],
        name: "Electric Bill",
      }),
    ],
    month: "2026-12",
    onAmountChange: fn(),
    onLeave: fn(),
    onRetry: fn(),
    holds: [
      {
        accountId: "thrift",
        accountName: "Thrift Checking",
        amount: 1800,
        month: "2026-12",
      },
      {
        accountId: "pursue",
        accountName: "Pursue Checking",
        amount: 460,
        month: "2026-12",
      },
    ],
    upcoming: [
      sampleBill({
        accountName: "Thrift Checking",
        amount: 1800,
        dates: ["2027-01-01"],
        isFixed: true,
        name: "Rent",
      }),
      sampleBill({
        amount: 40,
        dates: ["2027-01-06", "2027-01-13"],
        ledgerName: "Household",
        name: "Cleaning",
      }),
      sampleBill({
        amount: 60,
        dates: ["2027-01-12"],
        isFixed: true,
        ledgerName: "Household",
        name: "Phone",
      }),
    ],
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

export const MonthAndUpcoming: Story = {};

export const NoneDue: Story = { args: { bills: [], holds: [], upcoming: [] } };

export const SaveFailed: Story = {
  args: {
    editedAmounts: { "Electric Bill_2026-12-20": 131.5 },
    saves: { "Electric Bill_2026-12-20": { edit: 1, state: "failed" } },
  },
};
