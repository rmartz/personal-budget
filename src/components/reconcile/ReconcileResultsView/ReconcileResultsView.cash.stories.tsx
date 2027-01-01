import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { ReconcileResultsView } from "@/components/reconcile/ReconcileResultsView";
import { RECONCILE_RESULTS_VIEW_COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { Buy } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.stories";
import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { makeReconciliationResult } from "@/lib/reconciliation/fixtures";
import { recommendTrade } from "@/lib/reconciliation/posture-recommendation";

/** The Cash card's worked figures: the rows the cash splits into. */
const meta: Meta<typeof ReconcileResultsView> = {
  title: "Reconcile/ReconcileResultsView/Cash worksheet",
  component: ReconcileResultsView,
};

export default meta;

type Story = StoryObj<typeof ReconcileResultsView>;

const loweredBuy = recommendTrade({
  alreadyInvestedThisMonth: 0,
  freeCash: 2000,
  invested: 5000,
  ledgerTarget: 800,
  margin: 0,
  posture: Posture.Balanced,
  scheduledDeposits: 1500,
});

/** Opens the Cash card's worked figures and hovers a row's label. */
async function expectCashTermHint(
  canvasElement: HTMLElement,
  label: string,
  hint: string,
) {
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
      name: (name) => name.startsWith(label),
    }),
  );
  await waitFor(async () => {
    await expect(
      canvasElement.ownerDocument.querySelector('[data-slot="tooltip-content"]')
        ?.textContent,
    ).toBe(hint);
  });
}

/**
 * A month closed before accounts had targets: hovering its one Bills, credit
 * cards and Reserves row says what it counts.
 */
export const ExpensesAndReservesTooltip: Story = {
  args: Buy.args,
  play: async ({ canvasElement }) => {
    await expectCashTermHint(
      canvasElement,
      RECONCILE_RESULTS_VIEW_COPY.expensesAndReserves,
      RECONCILE_RESULTS_VIEW_COPY.expensesAndReservesHint,
    );
  },
};

/**
 * With each account's target, the worked figures split Bills ($400), Credit
 * cards ($1,100) and Reserves ($3,500, the accounts' floats) out of the $5,000
 * of Everyday and Savings targets; hovering Credit cards says what it is.
 */
export const BillsAndCardsSplit: Story = {
  args: {
    ...Buy.args,
    forCards: 1100,
    result: makeReconciliationResult({
      accountTargets: [
        {
          accountId: "checking",
          float: 1000,
          holds: 0,
          pays: 800,
          target: 1800,
          tier: ReconciliationAccountTier.ShortTerm,
        },
        {
          accountId: "savings",
          float: 2500,
          holds: 700,
          pays: 0,
          target: 3200,
          tier: ReconciliationAccountTier.Reserve,
        },
      ],
    }),
  },
  play: async ({ canvasElement }) => {
    await expectCashTermHint(
      canvasElement,
      RECONCILE_RESULTS_VIEW_COPY.creditCards,
      RECONCILE_RESULTS_VIEW_COPY.creditCardsHint,
    );
  },
};

/** With nothing held for cards there is no Credit cards row. */
export const NoCreditCards: Story = {
  args: { ...BillsAndCardsSplit.args, forCards: 0 },
  play: async ({ canvasElement }) => {
    await expectCashTermHint(
      canvasElement,
      RECONCILE_RESULTS_VIEW_COPY.bills,
      RECONCILE_RESULTS_VIEW_COPY.billsHint,
    );
  },
};

/** A closed month whose stored Bills and cards can't be told apart. */
export const BillsAndCardsTogether: Story = {
  args: { ...BillsAndCardsSplit.args, forCards: undefined },
  play: async ({ canvasElement }) => {
    await expectCashTermHint(
      canvasElement,
      RECONCILE_RESULTS_VIEW_COPY.billsAndCards,
      RECONCILE_RESULTS_VIEW_COPY.billsAndCardsHint,
    );
  },
};

/**
 * $1,500 of deposits scheduled for the Ledgers come off the cash no Ledger
 * holds yet.
 */
export const ScheduledForLedgers: Story = {
  args: {
    ...Buy.args,
    result: makeReconciliationResult({
      scheduledDeposits: { amount: 1500, notCovered: 0 },
      unallocatedCash: 7680,
    }),
  },
};

/** More is scheduled than the accounts hold, so $600 isn't covered. */
export const ScheduledBeyondTheCash: Story = {
  args: {
    ...Buy.args,
    result: makeReconciliationResult({
      scheduledDeposits: { amount: 9780, notCovered: 600 },
      unallocatedCash: 0,
    }),
  },
};

/** An $800 buy lowered to the $500 that isn't scheduled for the Ledgers. */
export const BuyLoweredByScheduledDeposits: Story = {
  args: {
    ...Buy.args,
    result: makeReconciliationResult({
      cashBalances: { longTerm: 4500, reserve: 3000, shortTerm: 1500 },
      grossInvestmentTarget: 800,
      holdingAllocations: [
        { accountId: "holding-a", allocatedAmount: loweredBuy.amount },
      ],
      recommendedInvestment: loweredBuy.amount,
      scheduledDeposits: { amount: 1500, notCovered: 0 },
      tierTargets: { longTerm: 3500, reserve: 3200, shortTerm: 1800 },
      trade: loweredBuy,
      unallocatedCash: 0,
    }),
  },
};

/** Cash is already short, so what is scheduled only stands beside the gap. */
export const ScheduledInACashGap: Story = {
  args: {
    ...Buy.args,
    result: makeReconciliationResult({
      cashBalances: { longTerm: 2000, reserve: 3000, shortTerm: 1500 },
      cashGap: 500,
      holdingAllocations: [],
      recommendedInvestment: 0,
      scheduledDeposits: { amount: 300, notCovered: 300 },
      tierTargets: { longTerm: 2000, reserve: 3200, shortTerm: 1800 },
      tierTransfers: [],
      unallocatedCash: 0,
    }),
  },
};

/**
 * All the cash left goes to a Bill due on the 1st. Its Ledger has $250 more of it
 * invested, and $400 isn't covered.
 */
export const NearbyBillNotCovered: Story = {
  args: {
    ...Buy.args,
    result: makeReconciliationResult({
      nearbyBills: {
        held: [{ amount: 11180, id: "rent_2027-01-01", invested: 250 }],
        invested: 250,
        notCovered: 400,
      },
      ledgerCash: 0,
      tierTargets: { longTerm: 0, reserve: 3200, shortTerm: 12980 },
      tierTransfers: [],
      unallocatedCash: 0,
    }),
  },
};
