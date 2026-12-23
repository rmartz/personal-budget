import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { WorkedFigureRow } from "@/components/reconcile/WorkedFigureRow/WorkedFigureRow";

const meta: Meta<typeof WorkedFigureRow> = {
  component: WorkedFigureRow,
  title: "Reconcile/WorkedFigureRow",
  args: { label: "Cash in accounts", value: "$16,700.00" },
  decorators: [
    (Story) => (
      <dl className="w-80 divide-y rounded-lg border">
        <Story />
      </dl>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof WorkedFigureRow>;

export const Default: Story = {};

export const Subtracted: Story = {
  args: { label: "Expenses", subtracted: true, value: "$3,485.00" },
};

/** The unusual case: a subtracted figure that is itself below zero. */
export const SubtractedNegative: Story = {
  args: { label: "Expenses", subtracted: true, value: "−$400.00" },
};

export const Total: Story = {
  args: {
    className: "border-t-2 font-semibold [&>dt]:text-foreground",
    label: "Free cash",
    value: "$2,180.00",
  },
};
