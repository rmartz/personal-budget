import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { ReconcileResultsView } from "@/components/reconcile/ReconcileResultsView";
import { RECONCILE_RESULTS_VIEW_COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { recommendTrade } from "@/lib/reconciliation/posture-recommendation";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";

const meta: Meta<typeof ReconcileResultsView> = {
  title: "Reconcile/ReconcileResultsView",
  component: ReconcileResultsView,
};

export default meta;

type Story = StoryObj<typeof ReconcileResultsView>;

const holdings = [
  { id: "stocks", name: "Total market", targetPercent: 60 },
  { id: "bonds", name: "Bonds", targetPercent: 40 },
];

/**
 * Conservative, $120 ahead: the ledgers' $400 buy, less $50 already invested
 * and the $120 ahead, is $230 to invest.
 */
const buyResult: ReconciliationResult = {
  cashBalances: { longTerm: 5000, reserve: 1000, shortTerm: 3000 },
  cashGap: 0,
  grossInvestmentTarget: 400,
  holdingAllocations: [
    { accountId: "stocks", allocatedAmount: 0 },
    { accountId: "bonds", allocatedAmount: 230 },
  ],
  // $5,000 of holdings, less $4,830 in the ledgers and $50 already
  // invested: the $120 margin.
  holdingsTotal: 5000,
  investmentMargin: 120,
  ledgerCash: 250,
  ledgerInvestedTotal: 4830,
  recommendedInvestment: 230,
  tierTargets: { longTerm: 4170, reserve: 2000, shortTerm: 2600 },
  trade: recommendTrade({
    alreadyInvestedThisMonth: 50,
    freeCash: 4150,
    invested: 5000,
    ledgerTarget: 400,
    margin: 120,
    posture: Posture.Conservative,
  }),
  tierTransfers: [
    {
      amount: 400,
      from: ReconciliationAccountTier.ShortTerm,
      to: ReconciliationAccountTier.Reserve,
    },
    {
      amount: 600,
      from: ReconciliationAccountTier.LongTerm,
      to: ReconciliationAccountTier.Reserve,
    },
  ],
  unallocatedCash: 3920,
};

export const Buy: Story = {
  args: {
    holdings,
    posture: Posture.Conservative,
    result: buyResult,
  },
};

/** The Buy month worked out per account, every transfer through checking. */
export const PerAccount: Story = {
  args: {
    ...Buy.args,
    accountBalances: { checking: 3000, mm: 5000, savings: 1000 },
    accounts: [
      { id: "checking", name: "Pursue Checking" },
      { id: "savings", name: "Alley Savings" },
      { id: "mm", name: "Money Market" },
    ],
    result: {
      ...buyResult,
      accountTargets: [
        {
          accountId: "checking",
          float: 1000,
          holds: 0,
          pays: 1600,
          target: 2600,
          tier: ReconciliationAccountTier.ShortTerm,
        },
        {
          accountId: "savings",
          float: 1800,
          holds: 200,
          pays: 0,
          target: 2000,
          tier: ReconciliationAccountTier.Reserve,
        },
        {
          accountId: "mm",
          float: 0,
          holds: 4170,
          pays: 0,
          target: 4170,
          tier: ReconciliationAccountTier.LongTerm,
        },
      ],
      accountTransfers: [
        { amount: 1000, fromAccountId: "checking", toAccountId: "savings" },
        { amount: 600, fromAccountId: "mm", toAccountId: "checking" },
      ],
      primaryAccountId: "checking",
      primaryInferred: true,
      tradeAccountId: "mm",
    },
  },
};

export const DeletedHolding: Story = {
  args: { ...Buy.args, holdings: [] },
};

export const EstimatedBills: Story = {
  args: { ...Buy.args, estimatedBillCount: 2 },
};

export const BuyAfterTransfers: Story = {
  args: {
    holdings,
    posture: Posture.Aggressive,
    result: {
      cashBalances: { longTerm: 100, reserve: 2000, shortTerm: 3000 },
      cashGap: 0,
      grossInvestmentTarget: 230,
      holdingAllocations: [{ accountId: "bonds", allocatedAmount: 230 }],
      investmentMargin: 0,
      ledgerCash: 250,
      recommendedInvestment: 230,
      tierTargets: { longTerm: 270, reserve: 2000, shortTerm: 2600 },
      tierTransfers: [
        {
          amount: 400,
          from: ReconciliationAccountTier.ShortTerm,
          to: ReconciliationAccountTier.LongTerm,
        },
      ],
      unallocatedCash: 20,
    },
  },
};

export const BuyWithoutEnoughCash: Story = {
  args: {
    holdings,
    posture: Posture.Aggressive,
    result: {
      cashBalances: { longTerm: 0, reserve: 2000, shortTerm: 2600 },
      cashGap: 500,
      grossInvestmentTarget: 500,
      holdingAllocations: [{ accountId: "bonds", allocatedAmount: 500 }],
      investmentMargin: 0,
      ledgerCash: 0,
      recommendedInvestment: 500,
      tierTargets: { longTerm: 0, reserve: 2000, shortTerm: 2600 },
      tierTransfers: [],
      unallocatedCash: 0,
    },
  },
};

export const Sell: Story = {
  args: {
    holdings,
    posture: Posture.Conservative,
    result: {
      cashBalances: { longTerm: 1000, reserve: 2000, shortTerm: 2600 },
      cashGap: 0,
      grossInvestmentTarget: -300,
      holdingAllocations: [],
      investmentMargin: -50,
      ledgerCash: 0,
      recommendedInvestment: -300,
      tierTargets: { longTerm: 1300, reserve: 2000, shortTerm: 2600 },
      trade: recommendTrade({
        alreadyInvestedThisMonth: 0,
        freeCash: 1000,
        invested: 5000,
        ledgerTarget: -300,
        margin: -50,
        posture: Posture.Conservative,
      }),
      tierTransfers: [],
      unallocatedCash: 1300,
    },
  },
};

export const SellBeforeTransfers: Story = {
  args: {
    holdings,
    posture: Posture.Aggressive,
    result: {
      cashBalances: { longTerm: 100, reserve: 2000, shortTerm: 0 },
      cashGap: 0,
      grossInvestmentTarget: 0,
      holdingAllocations: [],
      investmentMargin: 900,
      ledgerCash: 0,
      recommendedInvestment: -500,
      tierTargets: { longTerm: 0, reserve: 2000, shortTerm: 600 },
      // $500 short before the trade, so the sale covers it.
      trade: recommendTrade({
        alreadyInvestedThisMonth: 0,
        freeCash: -500,
        invested: 5000,
        ledgerTarget: 0,
        margin: 900,
        posture: Posture.Aggressive,
      }),
      tierTransfers: [
        {
          amount: 600,
          from: ReconciliationAccountTier.LongTerm,
          to: ReconciliationAccountTier.ShortTerm,
        },
      ],
      unallocatedCash: 0,
    },
  },
};

export const CashGap: Story = {
  args: {
    holdings: [],
    posture: Posture.Balanced,
    result: {
      cashBalances: { longTerm: 0, reserve: 0, shortTerm: 1000 },
      cashGap: 5010,
      grossInvestmentTarget: 0,
      holdingAllocations: [],
      investmentMargin: 0,
      ledgerCash: 0,
      recommendedInvestment: 0,
      tierTargets: { longTerm: 0, reserve: 4010, shortTerm: 2000 },
      tierTransfers: [],
      unallocatedCash: 0,
    },
  },
};

/**
 * No trade, and the cash covers the targets, a $700 Long-term reserve and the
 * ledger cash exactly: unallocated cash of $0.00.
 */
export const NothingUnallocated: Story = {
  args: {
    holdings: [],
    posture: Posture.Balanced,
    result: {
      cashBalances: { longTerm: 820, reserve: 2000, shortTerm: 2600 },
      cashGap: 0,
      grossInvestmentTarget: 0,
      holdingAllocations: [],
      investmentMargin: 0,
      ledgerCash: 120,
      recommendedInvestment: 0,
      tierTargets: { longTerm: 820, reserve: 2000, shortTerm: 2600 },
      tierTransfers: [],
      unallocatedCash: 0,
    },
  },
};

/**
 * A month closed before accounts had targets: hovering its one Bills and
 * reserves row says what it counts.
 */
export const BillsAndReservesTooltip: Story = {
  args: Buy.args,
  play: async ({ canvasElement }) => {
    const cash = within(canvasElement).getByRole("region", {
      name: RECONCILE_RESULTS_VIEW_COPY.cashHeading,
    });
    await userEvent.click(
      within(cash).getByRole("button", {
        name: (name) =>
          name.startsWith(RECONCILE_RESULTS_VIEW_COPY.workedFigures),
      }),
    );
    const group = within(canvasElement).getByRole("group", {
      name: RECONCILE_RESULTS_VIEW_COPY.cashBreakdown,
    });
    await userEvent.hover(
      within(group).getByRole("button", {
        name: (name) =>
          name.startsWith(RECONCILE_RESULTS_VIEW_COPY.billsAndReserves),
      }),
    );
    await waitFor(async () => {
      await expect(
        canvasElement.ownerDocument.querySelector(
          '[data-slot="tooltip-content"]',
        )?.textContent,
      ).toBe(RECONCILE_RESULTS_VIEW_COPY.billsAndReservesHint);
    });
  },
};

/** Both cards' worked figures opened: the trade's steps add up to $230. */
export const WorkedFiguresOpen: Story = {
  args: Buy.args,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const trigger of canvas.getAllByRole("button", {
      name: (name) =>
        name.startsWith(RECONCILE_RESULTS_VIEW_COPY.workedFigures),
    })) {
      await userEvent.click(trigger);
    }
    await expect(
      canvas.getByRole("group", {
        name: RECONCILE_RESULTS_VIEW_COPY.tradeBreakdown,
      }).textContent,
    ).toContain("+$230.00");
    await expect(
      canvas.getByRole("group", {
        name: RECONCILE_RESULTS_VIEW_COPY.cashBreakdown,
      }),
    ).toBeDefined();
  },
};

/**
 * With each account's target, the worked figures split Bills ($1,100) from
 * Reserves ($3,500, the accounts' floats); hovering Reserves says what it is.
 */
export const BillsAndReservesSplit: Story = {
  args: {
    ...Buy.args,
    result: {
      ...buyResult,
      accountTargets: [
        {
          accountId: "checking",
          float: 2000,
          holds: 0,
          pays: 600,
          target: 2600,
          tier: ReconciliationAccountTier.ShortTerm,
        },
        {
          accountId: "savings",
          float: 1500,
          holds: 500,
          pays: 0,
          target: 2000,
          tier: ReconciliationAccountTier.Reserve,
        },
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const cash = within(canvasElement).getByRole("region", {
      name: RECONCILE_RESULTS_VIEW_COPY.cashHeading,
    });
    await userEvent.click(
      within(cash).getByRole("button", {
        name: (name) =>
          name.startsWith(RECONCILE_RESULTS_VIEW_COPY.workedFigures),
      }),
    );
    const group = within(canvasElement).getByRole("group", {
      name: RECONCILE_RESULTS_VIEW_COPY.cashBreakdown,
    });
    await userEvent.hover(
      within(group).getByRole("button", {
        name: (name) => name.startsWith(RECONCILE_RESULTS_VIEW_COPY.reserves),
      }),
    );
    await waitFor(async () => {
      await expect(
        canvasElement.ownerDocument.querySelector(
          '[data-slot="tooltip-content"]',
        )?.textContent,
      ).toBe(RECONCILE_RESULTS_VIEW_COPY.reservesHint);
    });
  },
};
