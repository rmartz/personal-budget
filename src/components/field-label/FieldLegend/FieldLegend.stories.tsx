import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { FieldLegend } from "@/components/field-label/FieldLegend/FieldLegend";

const meta: Meta<typeof FieldLegend> = {
  args: { children: "Starting balances" },
  component: FieldLegend,
  decorators: [
    (Story) => (
      <fieldset>
        <Story />
      </fieldset>
    ),
  ],
  title: "Shared/FieldLegend",
};

export default meta;
type Story = StoryObj<typeof FieldLegend>;

export const Required: Story = {};

export const Optional: Story = { args: { optional: true } };
