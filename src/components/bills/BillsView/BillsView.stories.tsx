import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";

import { BillsView } from "@/components/bills/BillsView";
import { makeBillEntry } from "@/lib/bills/bill-tests/entry-fixtures";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const MONTHLY = { every: 1, unit: "month" } as const;
const QUARTERLY = { every: 3, unit: "month" } as const;
const TWO_WEEKS = { every: 2, unit: "week" } as const;
const HALF_YEAR = { every: 6, unit: "month" } as const;
const YEARLY = { every: 12, unit: "month" } as const;

const THRIFT = { payingAccountId: "thrift" };
const CARD = { cardId: "store" };

/** Name, Ledger, next due date, amount, schedule and what pays it. */
const SAMPLE_BILLS = (
  [
    ["Rent", "Home", "2027-01-01", 1800, MONTHLY, THRIFT],
    ["Phone", "Household", "2027-01-02", 60, MONTHLY, {}],
    ["Cleaning", "Household", "2027-01-06", 40, TWO_WEEKS, {}],
    ["Gym Membership", "Household", "2027-01-08", 35, MONTHLY, CARD],
    ["Internet", "Home", "2027-01-08", 75, MONTHLY, CARD],
    ["Water", "Home", "2027-01-10", 90, QUARTERLY, THRIFT],
    ["Music Streaming", "Fun", "2027-01-11", 10.99, MONTHLY, CARD],
    ["Video Streaming", "Fun", "2027-01-12", 15.99, MONTHLY, CARD],
    ["Gas", "Home", "2027-01-15", 110, MONTHLY, THRIFT],
    ["Student Loan", "Household", "2027-01-15", 240, MONTHLY, {}],
    ["Trash Pickup", "Home", "2027-01-18", 28, QUARTERLY, {}],
    ["Electric Bill", "Home", "2027-01-20", 120, MONTHLY, THRIFT],
    ["Renters Insurance", "Home", "2027-01-22", 18, MONTHLY, CARD],
    ["Pet Insurance", "Pets", "2027-01-24", 42, MONTHLY, CARD],
    ["Cloud Storage", "Fun", "2027-01-27", 2.99, MONTHLY, CARD],
    ["Newspaper", "Fun", "2027-02-01", 17, MONTHLY, CARD],
    ["Car Insurance", "Car Maintenance", "2027-03-03", 600, HALF_YEAR, {}],
    ["Dentist Plan", "Household", "2027-04-09", 85, QUARTERLY, {}],
    ["Registration", "Car Maintenance", "2027-05-14", 145, YEARLY, THRIFT],
    ["Password Manager", "Fun", "2027-09-30", 36, YEARLY, CARD],
    ["Warehouse Club", "Household", "2027-12-03", 65, YEARLY, CARD],
  ] as const
).map(([name, ledgerName, dueOn, amount, repeat, paidFrom], index) => {
  const estimated = ["Cleaning", "Electric Bill", "Gas", "Water"].includes(
    name,
  );
  return makeBillEntry({
    bill: {
      bill: {
        nextDueOn: dueOn,
        ...paidFrom,
        ...(estimated ? {} : { isFixed: true as const }),
      },
      cadence: { anchorOn: dueOn, ...repeat },
      id: `bill-${String(index)}`,
      name,
      periodAmount: amount,
    },
    facts: {
      nextPayment: { amount, dueOn, estimated },
      overdraws: name === "Water",
    },
    ledgerName,
  });
});

const meta: Meta<typeof BillsView> = {
  args: {
    accounts: [
      {
        id: "thrift",
        name: "Thrift Checking",
        tier: ReconciliationAccountTier.ShortTerm,
      },
    ],
    bills: SAMPLE_BILLS,
    cards: [{ id: "store", name: "Store Card" }],
    onAdd: fn(),
    onDelete: fn(),
    onEdit: fn(),
    today: "2026-12-29",
  },
  component: BillsView,
  parameters: { layout: "fullscreen" },
  title: "Bills/BillsView",
};

export default meta;
type Story = StoryObj<typeof BillsView>;

export const ManyBills: Story = {
  // The layer a swipe slides is its row's colour, so it never hides the shade.
  play: async ({ canvasElement }) => {
    const rows = [...canvasElement.querySelectorAll("li")];
    const shades = rows.map((row) => getComputedStyle(row).backgroundColor);
    const layers = rows.map((row) => {
      const layer = row.querySelector("[data-swipe-content]");
      return layer === null ? "" : getComputedStyle(layer).backgroundColor;
    });
    await expect(layers).toEqual(shades);
    await expect(new Set(shades).size).toBe(2);
  },
};

/** On a phone each row's due date and monthly cost sit under its amount. */
export const ManyBillsOnPhone: Story = {
  globals: { viewport: { value: "phone375" } },
  parameters: {
    viewport: {
      options: {
        phone375: {
          name: "Phone (375px)",
          styles: { height: "812px", width: "375px" },
          type: "mobile",
        },
      },
    },
  },
};

export const Empty: Story = { args: { bills: [] } };

export const Loading: Story = { args: { bills: [], isLoading: true } };

export const LoadError: Story = { args: { bills: [], hasError: true } };
