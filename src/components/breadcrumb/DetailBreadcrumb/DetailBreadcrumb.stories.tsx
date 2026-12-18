import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { DetailBreadcrumb } from "@/components/breadcrumb/DetailBreadcrumb/DetailBreadcrumb";

const meta = {
  component: DetailBreadcrumb,
  args: {
    current: "Everyday Spending",
    parentHref: "/ledgers",
    parentLabel: "Ledgers",
  },
} satisfies Meta<typeof DetailBreadcrumb>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const ParentOnly: Story = {
  args: {
    current: undefined,
    parentHref: "/goals",
    parentLabel: "Goals",
  },
};

export const LongNameAtPhoneWidth: Story = {
  args: {
    current:
      "Emergency repairs, appliances and everything else the house needs this year",
  },
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
};
