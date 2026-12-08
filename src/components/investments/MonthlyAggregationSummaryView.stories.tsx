import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { MonthlyAggregationSummaryView } from "./MonthlyAggregationSummaryView";

const meta: Meta<typeof MonthlyAggregationSummaryView> = {
  component: MonthlyAggregationSummaryView,
  title: "Investments/MonthlyAggregationSummaryView",
};

export default meta;
type Story = StoryObj<typeof MonthlyAggregationSummaryView>;

export const Empty: Story = {
  args: {
    rows: [],
  },
};

export const WithRows: Story = {
  args: {
    rows: [
      {
        cashBalance: 4200,
        investmentBalance: 12000,
        cashCap: 1000,
        ledgerId: "ledger-primary",
        ledgerName: "Primary",
        monthlyInvestmentTarget: 800,
      },
      {
        cashBalance: 1600,
        investmentBalance: 8400,
        cashCap: 1000,
        ledgerId: "ledger-travel-fund",
        ledgerName: "Travel Fund",
        monthlyInvestmentTarget: -360,
      },
      {
        cashBalance: 900,
        investmentBalance: 3500,
        cashCap: 1000,
        ledgerId: "ledger-emergency",
        ledgerName: "Emergency",
        monthlyInvestmentTarget: 0,
      },
    ],
  },
};
