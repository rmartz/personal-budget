import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import {
  DashboardView,
  type DashboardViewProps,
} from "@/components/dashboard/DashboardView";
import {
  makeDashboardGoal,
  makeDashboardLedger,
  makeDashboardProps,
  makeEmptyDashboardProps,
  makeLedgersCardProps,
  makeOutcome,
} from "@/components/dashboard/DashboardView/fixtures";
import {
  makeInvestmentsSummaryData,
  makeReconciliationResult,
} from "@/lib/reconciliation/fixtures";

const meta: Meta<typeof DashboardView> = {
  component: DashboardView,
  parameters: { layout: "fullscreen" },
  title: "Dashboard/DashboardView",
};

export default meta;
type Story = StoryObj<typeof DashboardView>;

function withStatus(status: "error" | "loading"): DashboardViewProps {
  const props = makeDashboardProps();
  return {
    accounts: { ...props.accounts, status },
    annuities: { ...props.annuities, status },
    bills: { ...props.bills, status },
    goals: { ...props.goals, status },
    investments: { ...props.investments, status },
    ledgers: { ...props.ledgers, status },
    reconcile: { ...props.reconcile, status },
  };
}

export const AllWell: Story = { args: makeDashboardProps() };

/** An overspent ledger, an over-target goal and balances still to enter. */
export const NeedsAttention: Story = {
  args: makeDashboardProps({
    goals: {
      goals: [
        makeDashboardGoal({
          fundedAmount: 1000,
          purchases: [{ amount: 1150, date: "2026-11-02", id: "p1" }],
        }),
      ],
      status: "ready",
    },
    ledgers: makeLedgersCardProps({
      ledgers: [
        makeDashboardLedger(),
        makeDashboardLedger({
          cashBalance: -130,
          id: "ledger-2",
          investmentBalance: 0,
          name: "Car Maintenance",
        }),
      ],
    }),
    reconcile: {
      ...makeDashboardProps().reconcile,
      outcome: makeOutcome({
        missingCardIds: ["card-a"],
        missingHoldingIds: ["acct-stocks", "acct-bonds"],
        result: undefined,
      }),
    },
  }),
};

/** Short of cash with a bill estimated, stale figures, and no last result. */
export const CashGap: Story = {
  args: makeDashboardProps({
    reconcile: {
      ...makeDashboardProps().reconcile,
      isOutOfDate: true,
      lastClosed: { outcome: makeOutcome({ result: undefined }) },
      outcome: makeOutcome({
        estimatedExpenseIds: ["electric"],
        result: makeReconciliationResult({ cashGap: 240, unallocatedCash: 0 }),
      }),
    },
  }),
};

/** A holding that can't be read, so the month has no result. */
export const UnreadableHolding: Story = {
  args: makeDashboardProps({
    reconcile: {
      ...makeDashboardProps().reconcile,
      hasUnreadableHolding: true,
      outcome: makeOutcome({ result: undefined }),
    },
  }),
};

export const Empty: Story = { args: makeEmptyDashboardProps() };

/** Every area loading: one skeleton holds the whole grid. */
export const Loading: Story = { args: withStatus("loading") };

/** One area still loading holds every card, so they appear together. */
export const OneAreaLoading: Story = {
  args: makeDashboardProps({
    investments: { ...makeDashboardProps().investments, status: "loading" },
  }),
};

/** One ledger: the Ledgers card still opens the Ledgers list, as the nav does (#1216). */
export const SingleLedger: Story = {
  args: makeDashboardProps({
    ledgers: makeLedgersCardProps({
      ledgers: [makeDashboardLedger()],
      transactions: makeLedgersCardProps().transactions?.filter(
        (tx) => tx.ledgerId === "ledger-1",
      ),
    }),
  }),
};

/** More ledgers than Ledger Balances lists: a negative one leads, the rest are counted. */
export const ManyLedgers: Story = {
  args: makeDashboardProps({
    ledgers: makeLedgersCardProps({
      ledgers: (
        [
          { cashBalance: 1200, name: "Everyday" },
          { cashBalance: -130, name: "Car Maintenance" },
          { cashBalance: 5200, name: "Emergency Fund" },
          { cashBalance: 840, name: "Vacation" },
          { cashBalance: 95, name: "Gifts" },
          { cashBalance: 2100, name: "Home Repairs" },
          { cashBalance: 310, name: "Pets" },
        ] as const
      ).map((ledger, i) =>
        makeDashboardLedger({ ...ledger, id: `ledger-${String(i + 1)}` }),
      ),
    }),
  }),
};

/** Ledgers with no transactions yet. */
export const NoTransactions: Story = {
  args: makeDashboardProps({
    ledgers: makeLedgersCardProps({ transactions: [] }),
  }),
};

/** Ledgers whose transactions couldn't be loaded. */
export const TransactionsUnavailable: Story = {
  args: makeDashboardProps({
    ledgers: makeLedgersCardProps({ transactions: undefined }),
  }),
};

/** The first Ledger deposits are dated after the balances (#1359). */
export const FirstDepositsScheduled: Story = {
  args: makeDashboardProps({
    investments: {
      data: makeInvestmentsSummaryData({
        ledgerFigures: [],
        scheduledDeposits: 600,
      }),
      status: "ready",
    },
  }),
};

export const LoadFailed: Story = { args: withStatus("error") };
