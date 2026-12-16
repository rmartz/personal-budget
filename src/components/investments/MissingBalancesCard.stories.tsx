import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { MissingBalancesCard } from "@/components/investments/MissingBalancesCard";

const meta: Meta<typeof MissingBalancesCard> = {
  component: MissingBalancesCard,
  title: "Investments/MissingBalancesCard",
};

export default meta;
type Story = StoryObj<typeof MissingBalancesCard>;

export const Default: Story = {
  args: { buysTotal: 450, sellsTotal: 120 },
};

export const NoLedgerActivity: Story = {
  args: { buysTotal: 0, sellsTotal: 0 },
};
