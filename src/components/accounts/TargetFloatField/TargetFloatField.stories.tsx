import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";

import { TargetFloatField } from "@/components/accounts/TargetFloatField";
import { TARGET_FLOAT_FIELD_COPY } from "@/components/accounts/TargetFloatField/TargetFloatField.copy";

const meta: Meta<typeof TargetFloatField> = {
  component: TargetFloatField,
  title: "Accounts/TargetFloatField",
  args: {
    error: undefined,
    id: "float",
    onChange: () => undefined,
    value: "2000",
  },
};

export default meta;
type Story = StoryObj<typeof TargetFloatField>;

export const Filled: Story = {};

export const WithHint: Story = {
  args: { hint: TARGET_FLOAT_FIELD_COPY.advancedHint },
};

export const WithError: Story = {
  args: { error: TARGET_FLOAT_FIELD_COPY.requiredError, value: "" },
};

export const ExplanationOpen: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.hover(within(canvasElement).getByRole("button"));
    // The popup is portaled out of the canvas. It opens with no delay.
    await expect(
      document.querySelector('[data-slot="tooltip-content"]')?.textContent,
    ).toBe(TARGET_FLOAT_FIELD_COPY.explanation);
  },
};
