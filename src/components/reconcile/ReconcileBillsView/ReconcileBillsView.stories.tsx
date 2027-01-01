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
  /** Its payments dated before this day count as paid. */
  balanceEnteredOn?: string;
}

function sampleBill({
  accountName,
  amount,
  balanceEnteredOn = "",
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
        isPaid: date < balanceEnteredOn,
        isPaidByEntryDay: date < balanceEnteredOn,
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
    onAmountChange: fn(),
    onLeave: fn(),
    onPaidChange: fn(),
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

export const Month: Story = {};

/** Mid-month: Rent, two of Phone's payments and one of Cleaning's have left. */
export const SomePaid: Story = {
  args: {
    bills: [
      sampleBill({
        accountName: "Thrift Checking",
        amount: 1800,
        dates: ["2026-12-01"],
        isFixed: true,
        name: "Rent",
        balanceEnteredOn: "2026-12-16",
      }),
      sampleBill({
        amount: 60,
        dates: ["2026-12-01", "2026-12-15", "2026-12-29"],
        isFixed: true,
        ledgerName: "Household",
        name: "Phone",
        balanceEnteredOn: "2026-12-16",
      }),
      sampleBill({
        amount: 40,
        dates: ["2026-12-09", "2026-12-16"],
        ledgerName: "Household",
        name: "Cleaning",
        balanceEnteredOn: "2026-12-16",
      }),
      sampleBill({
        amount: 120,
        dates: ["2026-12-20"],
        name: "Electric Bill",
      }),
    ],
  },
};

/**
 * A paid payment still at its estimate asks for what it cost (#1375). A fixed
 * one, one with its cost entered and one not paid yet don't.
 */
export const PaidEstimates: Story = {
  args: {
    bills: [
      sampleBill({
        accountName: "Thrift Checking",
        amount: 1800,
        dates: ["2026-12-01"],
        isFixed: true,
        name: "Rent",
        balanceEnteredOn: "2026-12-28",
      }),
      sampleBill({
        amount: 120,
        dates: ["2026-12-20"],
        name: "Electric Bill",
        balanceEnteredOn: "2026-12-28",
      }),
      sampleBill({
        amount: 40,
        dates: ["2026-12-09", "2026-12-16", "2026-12-23", "2026-12-30"],
        ledgerName: "Household",
        name: "Cleaning",
        balanceEnteredOn: "2026-12-28",
      }),
    ],
  },
};

export const SaveFailed: Story = {
  args: {
    editedAmounts: { "Electric Bill_2026-12-20": 131.5 },
    saves: { "Electric Bill_2026-12-20": { edit: 1, state: "failed" } },
  },
};

/**
 * Bills due before the next reconcile (#1360): the Ledgers and the cash left
 * cover all of Water but only part of Rent, and the second Cleaning has part of
 * its money invested.
 */
export const JustOutsideTheMonth: Story = {
  args: {
    nearbyBills: [
      sampleBill({
        accountName: "Thrift Checking",
        amount: 1800,
        dates: ["2027-01-01"],
        isFixed: true,
        name: "Rent",
      }),
      sampleBill({ amount: 45, dates: ["2027-01-04"], name: "Water" }),
      sampleBill({
        amount: 40,
        dates: ["2027-01-02", "2027-01-05"],
        ledgerName: "Household",
        name: "Cleaning",
      }),
    ],
    nearbyHeld: {
      "Cleaning_2027-01-02": { amount: 40, id: "Cleaning_2027-01-02" },
      "Cleaning_2027-01-05": {
        amount: 10,
        id: "Cleaning_2027-01-05",
        invested: 25,
      },
      "Rent_2027-01-01": { amount: 700, id: "Rent_2027-01-01" },
      "Water_2027-01-04": { amount: 45, id: "Water_2027-01-04" },
    },
  },
};

/** One marked Paid since its account's balance was entered, held in part (#1384). */
export const JustOutsidePaidButStillHeld: Story = {
  args: {
    nearbyBills: [
      sampleBill({
        accountName: "Thrift Checking",
        amount: 1800,
        balanceEnteredOn: "2027-01-02",
        dates: ["2027-01-01"],
        isFixed: true,
        name: "Rent",
      }),
    ],
    nearbyHeld: {
      "Rent_2027-01-01": { amount: 700, id: "Rent_2027-01-01" },
    },
  },
};
