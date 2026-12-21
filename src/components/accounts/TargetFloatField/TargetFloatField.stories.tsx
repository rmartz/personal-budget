import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";

import { TargetFloatField } from "@/components/accounts/TargetFloatField";
import { TARGET_FLOAT_FIELD_COPY } from "@/components/accounts/TargetFloatField/TargetFloatField.copy";
import { optionalLabelText } from "@/components/field-label/FieldLabel";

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

export const Blank: Story = {
  args: { value: "" },
};

export const WithError: Story = {
  args: { error: TARGET_FLOAT_FIELD_COPY.invalidError, value: "-5" },
};

/** Clicking the label focuses the input. */
export const LabelFocusesInput: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText(TARGET_FLOAT_FIELD_COPY.label));
    await expect(
      canvas.getByLabelText(optionalLabelText(TARGET_FLOAT_FIELD_COPY.label)),
    ).toBe(document.activeElement);
  },
};
