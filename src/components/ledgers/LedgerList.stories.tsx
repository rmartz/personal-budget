import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { LedgerList } from "./LedgerList";

const meta: Meta<typeof LedgerList> = {
  component: LedgerList,
  title: "Ledgers/LedgerList",
  args: {
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onNewLedger: () => {},
    onEditLedger: () => Promise.resolve(),
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDeleteLedger: () => {},
  },
};

export default meta;
type Story = StoryObj<typeof LedgerList>;

export const Empty: Story = {
  args: {
    ledgers: [],
    isLoading: false,
  },
};

export const Loading: Story = {
  args: {
    ledgers: [],
    isLoading: true,
  },
};

export const Populated: Story = {
  args: {
    isLoading: false,
    ledgers: [
      {
        id: "1",
        name: "Everyday Spending",
        cashCap: 2000,
        cashBalance: 1250.0,
        investmentBalance: 500.0,
        goalsCount: 2,
      },
      {
        id: "2",
        name: "Emergency Fund",
        cashCap: undefined,
        cashBalance: 8500.75,
        investmentBalance: 0,
        goalsCount: 0,
      },
      {
        id: "3",
        name: "Vacation",
        cashCap: 5000,
        cashBalance: 300.5,
        investmentBalance: 1200.0,
        goalsCount: 1,
      },
    ],
  },
};

export const WithActivity: Story = {
  args: {
    ...Populated.args,
    activityByLedger: {
      "1": { date: new Date(2026, 11, 3), amount: -42.17 },
      "3": { date: new Date(2026, 10, 28), amount: 300 },
    },
  },
};

export const LedgerWithoutCap: Story = {
  args: {
    isLoading: false,
    ledgers: [
      {
        id: "1",
        name: "Open Savings",
        cashCap: undefined,
        cashBalance: 4200.0,
        investmentBalance: 800.0,
        goalsCount: 0,
      },
    ],
  },
};

export const Mobile: Story = {
  parameters: {
    viewport: { defaultViewport: "mobile1" },
  },
  args: {
    isLoading: false,
    ledgers: [
      {
        id: "1",
        name: "Everyday Spending",
        cashCap: 2000,
        cashBalance: 1250.0,
        investmentBalance: 500.0,
        goalsCount: 2,
      },
      {
        id: "2",
        name: "Emergency Fund",
        cashCap: undefined,
        cashBalance: 8500.75,
        investmentBalance: 0,
        goalsCount: 0,
      },
    ],
  },
};
