import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";

import { ReconcileCashTiersView } from "@/components/reconcile/ReconcileCashTiersView";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const { LongTerm, Reserve, ShortTerm } = ReconciliationAccountTier;

const tiers = [
  { current: 3200, label: "Everyday", target: 4810, tier: ShortTerm },
  { current: 12000, label: "Savings", target: 10080, tier: Reserve },
  { current: 5000, label: "Long-term", target: 5310, tier: LongTerm },
];

const meta: Meta<typeof ReconcileCashTiersView> = {
  args: {
    accountBalances: { checking: 3000, mm: 5000, savings: 12000, thrift: 200 },
    accounts: [
      { id: "checking", name: "Pursue Checking" },
      { id: "thrift", name: "Thrift Checking" },
      { id: "savings", name: "Alley Savings" },
      { id: "mm", name: "Money Market" },
    ],
    tiers,
  },
  component: ReconcileCashTiersView,
  title: "Reconcile/ReconcileCashTiersView",
};

export default meta;
type Story = StoryObj<typeof ReconcileCashTiersView>;

export const PerAccount: Story = {
  args: {
    accountTargets: [
      {
        accountId: "checking",
        float: 2500,
        holds: 0,
        pays: 1400,
        target: 3900,
        tier: ShortTerm,
      },
      {
        accountId: "thrift",
        float: 500,
        holds: 0,
        pays: 410,
        target: 910,
        tier: ShortTerm,
      },
      {
        accountId: "savings",
        float: 10000,
        holds: 80,
        pays: 0,
        target: 10080,
        tier: Reserve,
      },
      {
        accountId: "mm",
        float: 0,
        holds: 5310,
        pays: 0,
        target: 5310,
        tier: LongTerm,
      },
    ],
    primaryAccountId: "checking",
  },
};

/**
 * Expand Everyday: what each account pays shows under it, in two sums. Expand
 * Savings: what it holds for the cards' pending charges shows the same way.
 */
export const WithBillsAndCards: Story = {
  args: {
    ...PerAccount.args,
    billTotals: { checking: 1920 },
    cardTotals: { checking: 640, thrift: 80 },
    reserveTotals: { savings: 80 },
  },
};

/** A tier and its accounts share one shade, so opening one changes no other. */
export const TierOpened: Story = {
  args: { ...PerAccount.args },
  play: async ({ canvasElement }) => {
    const shades = () =>
      [...canvasElement.querySelectorAll("tbody")].map(
        (tier) => getComputedStyle(tier).backgroundColor,
      );
    const closed = shades();
    await expect(closed[1]).not.toBe(closed[0]);
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Everyday" }),
    );
    await expect(shades()).toEqual(closed);
  },
};

export const ClosedBeforeAccountTargets: Story = {
  args: {},
};
