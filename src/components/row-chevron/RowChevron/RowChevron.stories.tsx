import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { RowChevron } from "@/components/row-chevron/RowChevron";

const meta: Meta<typeof RowChevron> = {
  title: "Shared/RowChevron",
  component: RowChevron,
};

export default meta;
type Story = StoryObj<typeof RowChevron>;

export const Default: Story = {};

/** At the end of a row that opens something. */
export const InARow: Story = {
  render: () => (
    <div className="flex w-80 items-center justify-between gap-2 rounded-md border px-4 py-3 text-sm">
      <span className="font-medium">Car Insurance</span>
      <RowChevron />
    </div>
  ),
};
