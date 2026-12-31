import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, waitFor } from "storybook/test";

import { SAVINGS_GOAL_LIST_ITEM_COPY } from "@/components/savings-goals/copy";
import { SavingsGoalListItemView } from "@/components/savings-goals/SavingsGoalListItem";
import { CLOSED_SWIPE } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/closed-swipe";

const meta: Meta<typeof SavingsGoalListItemView> = {
  component: SavingsGoalListItemView,
  title: "Savings Goals/SavingsGoalListItem",
  decorators: [
    // A wide size container, as in a wide goals card, so the row shows its
    // # column (#826): at least the table's 48rem breakpoint. A story with
    // `narrowCard` gets a phone's card instead.
    (Story, { parameters }) => (
      <div
        className={
          parameters["narrowCard"] === true
            ? "@container w-[22rem]"
            : "@container w-[52rem]"
        }
      >
        <table>
          <tbody>
            <Story />
          </tbody>
        </table>
      </div>
    ),
  ],
  args: {
    swipe: CLOSED_SWIPE,
    rank: 1,
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDeleteDialogOpenChange: () => {},
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDeleteMenuClick: () => {},
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDeleteConfirm: () => {},
    onEdit: () => Promise.resolve(),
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
  owedAmount: 0,
  priority: 1,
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
 * With a pointer that can hover, the actions stay hidden until it does. The
 * row's own cell takes no width but its chevron's: the table's heading holds
 * the column open for them (checked in LedgerDetailView's layout stories).
 */
export const Default: Story = {
  args: {
    goal,
    deleteDialogOpen: false,
  },
  play: async ({ canvasElement }) => {
    await expect(actionsOpacity(canvasElement)).toBe("0");
    // The cell takes no width but its chevron's, with its margin.
    const cell = canvasElement.querySelector("[data-goals-actions-cell]");
    const chevron = cell?.querySelector("[data-row-chevron]");
    await expect(cell?.getBoundingClientRect().width).toBe(
      (chevron?.getBoundingClientRect().width ?? 0) + 16,
    );
  },
};

/**
 * Escape closes the menu and returns focus to the ⋯ button, so the actions
 * stay shown for the keyboard; they hide once focus leaves the row.
 */
export const MenuClosedByEscape: Story = {
  args: {
    goal,
    deleteDialogOpen: false,
  },
  play: async ({ canvasElement }) => {
    const trigger = canvasElement.querySelector<HTMLElement>(
      `[aria-label="${SAVINGS_GOAL_LIST_ITEM_COPY.overflowMenuLabel}"]`,
    );
    if (trigger === null) throw new Error("Expected the menu button");
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(async () => {
      await expect(trigger.getAttribute("aria-expanded")).toBe("true");
    });
    await userEvent.keyboard("{Escape}");
    await waitFor(async () => {
      await expect(canvasElement.ownerDocument.activeElement).toBe(trigger);
    });
    await waitFor(async () => {
      await expect(actionsOpacity(canvasElement)).toBe("1");
    });
    trigger.blur();
    await waitFor(async () => {
      await expect(actionsOpacity(canvasElement)).toBe("0");
    });
  },
};

/** Keyboard focus inside the row shows its actions, so keyboards reach them. */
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
 * Closing the menu with a click outside hides the actions again, though the
 * menu hands focus back to its ⋯ button (#826 UAT).
 */
export const MenuClosedByOutsideClick: Story = {
  args: {
    goal,
    deleteDialogOpen: false,
  },
  play: async ({ canvasElement }) => {
    const trigger = canvasElement.querySelector<HTMLElement>(
      `[aria-label="${SAVINGS_GOAL_LIST_ITEM_COPY.overflowMenuLabel}"]`,
    );
    if (trigger === null) throw new Error("Expected the menu button");
    await userEvent.click(trigger);
    await waitFor(async () => {
      await expect(trigger.getAttribute("aria-expanded")).toBe("true");
    });
    await waitFor(async () => {
      await expect(actionsOpacity(canvasElement)).toBe("1");
    });
    await userEvent.click(canvasElement.ownerDocument.body);
    await waitFor(async () => {
      await expect(trigger.getAttribute("aria-expanded")).toBe("false");
    });
    await waitFor(async () => {
      await expect(actionsOpacity(canvasElement)).toBe("0");
    });
  },
};

/**
 * The goal's open menu. The actions stay visible while the menu is open,
 * though the pointer is in the menu.
 */
export const MenuOpen: Story = {
  args: {
    goal,
    deleteDialogOpen: false,
    dropdownOpen: true,
  },
  play: async ({ canvasElement }) => {
    await waitFor(async () => {
      await expect(actionsOpacity(canvasElement)).toBe("1");
    });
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
      owedAmount: 0,
    },
    deleteDialogOpen: false,
  },
};

export const Overfunded: Story = {
  args: {
    goal: {
      ...goal,
      fundedAmount: 11500,
      owedAmount: 0,
    },
    deleteDialogOpen: false,
  },
};

/** Funded for purchases past the target: "Overspent", pale blue past the target, no amber. */
export const Overspent: Story = {
  args: {
    goal: {
      ...goal,
      fundedAmount: 12000,
      owedAmount: 0,
      purchases: [{ id: "p1", amount: 12000, date: "2026-03-09" }],
    },
    deleteDialogOpen: false,
  },
};

/** When it is expected to be funded, under its progress (#1067). */
export const WithEta: Story = {
  args: {
    goal,
    eta: { kind: "eta", date: new Date(2027, 2, 1) },
    deleteDialogOpen: false,
  },
};

/** The ETA under the name in a phone's card (#1067). */
export const WithEtaNarrow: Story = {
  ...WithEta,
  parameters: { narrowCard: true },
};

/** The Ledger's Budgets take every deposit: no date, and why (#1067). */
export const NoRateLeft: Story = {
  args: {
    goal,
    eta: { kind: "no-rate" },
    deleteDialogOpen: false,
  },
};

export const TargetAboveCashCap: Story = {
  args: {
    goal,
    ledger: { cashCap: 5000, name: "Travel" },
    deleteDialogOpen: false,
  },
};

/** Spent ahead of its funding until later deposits fill it. */
export const Owed: Story = {
  args: {
    goal: {
      ...goal,
      fundedAmount: 4000,
      owedAmount: 6000,
      purchases: [
        { id: "p1", amount: 10000, date: "2026-03-09", transactionId: "t1" },
      ],
    },
    deleteDialogOpen: false,
  },
};

/** Deleting a goal spent ahead: the dialog says where the shortfall goes. */
export const OwedDeleting: Story = {
  args: {
    goal: {
      ...goal,
      fundedAmount: 4000,
      owedAmount: 6000,
      purchases: [
        { id: "p1", amount: 10000, date: "2026-03-09", transactionId: "t1" },
      ],
    },
    deleteDialogOpen: true,
  },
};

/**
 * In a narrow card, such as on a phone, the row's progress and target show
 * under its name, so the table fits without scrolling sideways (#1262).
 */
export const NarrowCard: Story = {
  args: { goal, deleteDialogOpen: false },
  parameters: { narrowCard: true },
};
