import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";

import { GoalKindField } from "@/components/savings-goals/GoalKindField";
import { GOAL_KIND_FIELD_COPY } from "@/components/savings-goals/GoalKindField/GoalKindField.copy";

const meta: Meta<typeof GoalKindField> = {
  component: GoalKindField,
  title: "Savings Goals/GoalKindField",
  args: {
    value: "single",
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onChange: () => {},
  },
};

export default meta;
type Story = StoryObj<typeof GoalKindField>;

export const OnePurchase: Story = {};

export const SeveralPurchases: Story = { args: { value: "multi" } };

/** A goal with purchases can't go back to one: disabled, with why. */
export const OnePurchaseLocked: Story = {
  args: { value: "multi", singleLock: "purchases" },
};

/** A budget refills, so it can't be one purchase. */
export const BudgetLocked: Story = {
  args: { value: "multi", singleLock: "budget" },
};

/** Saving the kind: the toggle waits. */
export const Saving: Story = { args: { disabled: true } };

/** A one-purchase goal with purchases asks before taking several. */
export const ConfirmSeveralPurchases: Story = {
  args: { confirmMulti: true },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      page.getByRole("button", { name: GOAL_KIND_FIELD_COPY.multiOption }),
    );
    await expect(
      await page.findByText(GOAL_KIND_FIELD_COPY.confirmDescription),
    ).toBeVisible();
  },
};
