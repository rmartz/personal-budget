import type { Meta, StoryObj } from "@storybook/nextjs-vite";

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

export const ClosedBeforeAccountTargets: Story = {
  args: {},
};

/** No Long-term Account, so Savings keeps Long-term's target (#1213). */
export const IncludesTierWithNoAccount: Story = {
  args: {
    accountTargets: [
      {
        accountId: "checking",
        float: 2500,
        holds: 0,
        pays: 2310,
        target: 4810,
        tier: ShortTerm,
      },
      {
        accountId: "savings",
        float: 10_000,
        holds: 5390,
        pays: 0,
        target: 15_390,
        tier: Reserve,
      },
    ],
    tiers: [
      { current: 3200, label: "Everyday", target: 4810, tier: ShortTerm },
      {
        current: 12_000,
        includes: ["Long-term"],
        label: "Savings",
        target: 15_390,
        tier: Reserve,
      },
    ],
  },
};
