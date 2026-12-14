import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ReconcileFixedExpenseView } from "./ReconcileFixedExpenseView";

const meta: Meta<typeof ReconcileFixedExpenseView> = {
  component: ReconcileFixedExpenseView,
  title: "Reconcile/ReconcileFixedExpenseView",
  decorators: [
    (Story) => (
      <ul className="max-w-md">
        <Story />
      </ul>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof ReconcileFixedExpenseView>;

export const NeverSaved: Story = {
  args: { currentAmount: 1800, name: "Rent", onEdit: () => undefined },
};

export const ChangedSinceSaved: Story = {
  args: {
    ...NeverSaved.args,
    currentAmount: 1900,
    isSaved: true,
    savedAmount: 1800,
    showsSavedAmount: true,
  },
};

export const UpdatingSavedMonth: Story = {
  args: { ...ChangedSinceSaved.args, showsSavedAmount: false },
};

export const AddedSinceSaved: Story = {
  args: { ...ChangedSinceSaved.args, savedAmount: undefined },
};
