import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { FieldLabel } from "@/components/field-label/FieldLabel/FieldLabel";

const meta: Meta<typeof FieldLabel> = {
  args: { children: "From budget", htmlFor: "field" },
  component: FieldLabel,
  title: "Shared/FieldLabel",
};

export default meta;
type Story = StoryObj<typeof FieldLabel>;

export const Required: Story = {};

export const Optional: Story = { args: { optional: true } };
