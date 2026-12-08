import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Posture } from "@/lib/firebase/schema/investments";

import { InvestmentsView } from "./InvestmentsView";
import {
  makeHoldingSplitRow,
  makeInvestmentAccount,
  makeInvestmentsSummary,
  makeLedgerInvestmentRow,
} from "./test-fixtures";

const meta: Meta<typeof InvestmentsView> = {
  component: InvestmentsView,
  title: "Investments/InvestmentsView",
};

export default meta;
type Story = StoryObj<typeof InvestmentsView>;

const accounts = [
  makeInvestmentAccount(),
  makeInvestmentAccount({
    id: "acct-intl",
    name: "Intl Stocks (VXUS)",
    currentPercent: 25,
    targetPercent: 25,
  }),
  makeInvestmentAccount({
    id: "acct-bonds",
    name: "Bonds (BND)",
    currentPercent: 20,
    targetPercent: 15,
  }),
];

const summary = makeInvestmentsSummary({
  holdingSplit: [
    makeHoldingSplitRow({ amount: 330 }),
    makeHoldingSplitRow({
      accountId: "acct-intl",
      accountName: "Intl Stocks (VXUS)",
      amount: 0,
    }),
    makeHoldingSplitRow({
      accountId: "acct-bonds",
      accountName: "Bonds (BND)",
      amount: 0,
    }),
  ],
  ledgerRows: [
    makeLedgerInvestmentRow(),
    makeLedgerInvestmentRow({
      cashBalance: 1000,
      investmentBalance: 2150,
      ledgerId: "ledger-travel",
      ledgerName: "Travel Fund",
      netBuySell: -120,
    }),
  ],
  totalInvested: 8550,
});

export const Loading: Story = {
  args: { accounts, isLoading: true, posture: Posture.Balanced, summary },
};

export const WithData: Story = {
  args: { accounts, isLoading: false, posture: Posture.Balanced, summary },
};

export const NetSell: Story = {
  args: {
    accounts,
    isLoading: false,
    posture: Posture.Conservative,
    summary: makeInvestmentsSummary({
      buysTotal: 0,
      holdingSplit: [],
      recommendedAmount: -240,
      sellsTotal: 240,
    }),
  },
};

export const NoInvestmentAccounts: Story = {
  args: { accounts: [], isLoading: false, posture: Posture.Balanced, summary },
};

export const NoLedgers: Story = {
  args: {
    accounts,
    isLoading: false,
    posture: Posture.Balanced,
    summary: makeInvestmentsSummary({
      buysTotal: 0,
      holdingSplit: [],
      ledgerRows: [],
      recommendedAmount: 0,
      sellsTotal: 0,
      totalInvested: 0,
    }),
  },
};
