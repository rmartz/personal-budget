import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { LedgerNextSteps } from "@/components/ledger-detail/LedgerNextSteps/LedgerNextSteps";

const meta: Meta<typeof LedgerNextSteps> = {
  title: "Ledgers/LedgerNextSteps",
  component: LedgerNextSteps,
  args: {
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onAddBill: () => {},
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onAddBudget: () => {},
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onAddDeposit: () => {},
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onAddExpense: () => {},
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onAddGoal: () => {},
  },
};

export default meta;
type Story = StoryObj<typeof LedgerNextSteps>;

export const Default: Story = {};
