import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor } from "storybook/test";

import { SAVINGS_GOAL_LIST_ITEM_COPY } from "@/components/savings-goals/copy";
import { SavingsGoalListItemView } from "@/components/savings-goals/SavingsGoalListItem";

const meta: Meta<typeof SavingsGoalListItemView> = {
  component: SavingsGoalListItemView,
  title: "Savings Goals/SavingsGoalListItem",
  decorators: [
    // A wide size container, as in a wide goals card, so the row shows its
    // # column (#826).
    (Story) => (
      <div className="@container w-[40rem]">
        <table>
          <tbody>
            <Story />
          </tbody>
        </table>
      </div>
    ),
  ],
  args: {
    isFirst: false,
    isLast: false,
    prevGoalId: "goal-0",
    nextGoalId: "goal-2",
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDeleteDialogOpenChange: () => {},
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDeleteMenuClick: () => {},
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDeleteConfirm: () => {},
    onEdit: () => Promise.resolve(),
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onReorder: () => {},
  },
};

export default meta;
type Story = StoryObj<typeof SavingsGoalListItemView>;

const goal = {
  id: "goal-1",
  ledgerId: "ledger-1",
  name: "Emergency Fund",
  targetAmount: 10000,
  fundedAmount: 3500,
  priority: 1,
  kind: "single" as const,
  purchases: [],
  closedPeriods: [],
};

/** The row's edit and menu controls, shown only on hover or focus (#826). */
function actionsOpacity(canvasElement: HTMLElement) {
  const actions = canvasElement.querySelector("[data-goal-actions]");
  if (actions === null) throw new Error("Expected the row's actions");
  return getComputedStyle(actions).opacity;
}

/**
 * With a pointer that can hover, the actions stay hidden until it does, and
 * their cell takes no width: they float over the row's end when shown.
 */
export const Default: Story = {
  args: {
    goal,
    deleteDialogOpen: false,
  },
  play: async ({ canvasElement }) => {
    await expect(actionsOpacity(canvasElement)).toBe("0");
    const cell = canvasElement.querySelector("td:last-child");
    await expect(cell?.getBoundingClientRect().width).toBe(0);
  },
};

/** Focus inside the row shows its actions, so keyboards can reach them. */
export const ActionsFocused: Story = {
  args: {
    goal,
    deleteDialogOpen: false,
  },
  play: async ({ canvasElement }) => {
    const trigger = canvasElement.querySelector<HTMLElement>(
      `[aria-label="${SAVINGS_GOAL_LIST_ITEM_COPY.overflowMenuLabel}"]`,
    );
    trigger?.focus();
    await waitFor(async () => {
      await expect(actionsOpacity(canvasElement)).toBe("1");
    });
  },
};

/**
 * The top goal's menu, with "Move up" disabled. The actions stay visible
 * while the menu is open, though the pointer is in the menu.
 */
export const FirstItem: Story = {
  args: {
    goal,
    deleteDialogOpen: false,
    dropdownOpen: true,
    isFirst: true,
    prevGoalId: undefined,
  },
  play: async ({ canvasElement }) => {
    await waitFor(async () => {
      await expect(actionsOpacity(canvasElement)).toBe("1");
    });
  },
};

/** The bottom goal's menu, with "Move down" disabled. */
export const LastItem: Story = {
  args: {
    goal,
    deleteDialogOpen: false,
    dropdownOpen: true,
    isLast: true,
    nextGoalId: undefined,
  },
};

export const DeleteMenuOpen: Story = {
  args: {
    goal,
    deleteDialogOpen: false,
    dropdownOpen: true,
  },
};

export const ConfirmDialogOpen: Story = {
  args: {
    goal,
    deleteDialogOpen: true,
  },
};

export const Funded: Story = {
  args: {
    goal: {
      ...goal,
      fundedAmount: 10000,
    },
    deleteDialogOpen: false,
  },
};

export const Overfunded: Story = {
  args: {
    goal: {
      ...goal,
      fundedAmount: 11500,
    },
    deleteDialogOpen: false,
  },
};

/** Purchases past the target: "Overspent", and a red segment past the funded target. */
export const Overspent: Story = {
  args: {
    goal: {
      ...goal,
      fundedAmount: 12000,
      purchases: [{ id: "p1", amount: 12000, date: "2026-03-09" }],
    },
    deleteDialogOpen: false,
  },
};

export const TargetAboveCashCap: Story = {
  args: {
    cashCap: 5000,
    goal,
    deleteDialogOpen: false,
  },
};
