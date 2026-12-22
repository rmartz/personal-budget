import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";

import { optionalLabelText } from "@/components/field-label/FieldLabel";
import { ALREADY_SAVED_FIELD_COPY } from "@/components/savings-goals/AlreadySavedField";
import {
  EDIT_SAVINGS_GOAL_DIALOG_COPY,
  GOAL_LEDGER_FIELD_COPY,
} from "@/components/savings-goals/copy";
import { EditSavingsGoalDialog } from "@/components/savings-goals/EditSavingsGoalDialog/EditSavingsGoalDialog";
import { TARGET_CASH_CAP_WARNING_COPY } from "@/components/savings-goals/TargetCashCapWarning/TargetCashCapWarning.copy";
import { UnreadableLedgerError } from "@/lib/unreadable-ledger-error";

const meta: Meta<typeof EditSavingsGoalDialog> = {
  component: EditSavingsGoalDialog,
  title: "Savings Goals/EditSavingsGoalDialog",
  args: {
    goal: {
      id: "goal-1",
      ledgerId: "ledger-1",
      name: "Emergency Fund",
      targetAmount: 5000,
      fundedAmount: 1000,
      owedAmount: 0,
      priority: 1,
      purchases: [],
      closedPeriods: [],
    },
    onSave: () => Promise.resolve(),
  },
};

export default meta;
type Story = StoryObj<typeof EditSavingsGoalDialog>;

export const Default: Story = {};

export const HighPriority: Story = {
  args: {
    goal: {
      id: "goal-2",
      ledgerId: "ledger-1",
      name: "Vacation",
      targetAmount: 2000,
      fundedAmount: 500,
      owedAmount: 0,
      priority: 2,
      purchases: [],
      closedPeriods: [],
    },
  },
};

/** A goal with $400 spent of its $3,000 target, for the spending notes. */
const partlySpentGoal = {
  id: "goal-3",
  ledgerId: "ledger-1",
  name: "Vacation",
  targetAmount: 3000,
  fundedAmount: 900,
  owedAmount: 0,
  priority: 2,
  purchases: [
    { id: "p1", amount: 400, date: "2026-03-09", transactionId: "tx-1" },
  ],
  closedPeriods: [],
};

/** Opens the dialog and types a new target. */
async function typeTarget(canvasElement: HTMLElement, target: string) {
  const page = within(canvasElement.ownerDocument.body);
  await userEvent.click(
    page.getByRole("button", {
      name: EDIT_SAVINGS_GOAL_DIALOG_COPY.editGoalButton,
    }),
  );
  const input = await page.findByLabelText(
    EDIT_SAVINGS_GOAL_DIALOG_COPY.targetAmountLabel,
  );
  await userEvent.clear(input);
  await userEvent.type(input, target);
  return page;
}

/** A target equal to what was spent: the spending meets it. */
export const TargetMeetsSpending: Story = {
  args: { goal: partlySpentGoal, showTriggerLabel: true },
  play: async ({ canvasElement }) => {
    const page = await typeTarget(canvasElement, "400");
    await expect(
      page.getByText(
        EDIT_SAVINGS_GOAL_DIALOG_COPY.targetOutcome["spent-meets-target"](
          "$400.00",
        ),
      ),
    ).toBeVisible();
  },
};

/** A target below what was spent: the spending is more than it. */
export const TargetBelowSpending: Story = {
  args: { goal: partlySpentGoal, showTriggerLabel: true },
  play: async ({ canvasElement }) => {
    const page = await typeTarget(canvasElement, "250");
    await expect(
      page.getByText(
        EDIT_SAVINGS_GOAL_DIALOG_COPY.targetOutcome["spent-past-target"](
          "$400.00",
        ),
      ),
    ).toBeVisible();
  },
};

export const WithLedgerChoice: Story = {
  args: {
    ledgers: [
      { cashCap: undefined, id: "ledger-1", name: "Emergency Fund" },
      { cashCap: undefined, id: "ledger-2", name: "Travel" },
    ],
    showTriggerLabel: true,
  },
};

/** The goal's ledger has a record that can't be read, so it can't move. */
export const LedgerUnreadable: Story = {
  args: {
    ...WithLedgerChoice.args,
    isLedgerUnreadable: true,
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      page.getByRole("button", {
        name: EDIT_SAVINGS_GOAL_DIALOG_COPY.editGoalButton,
      }),
    );
    await expect(
      await page.findByLabelText(GOAL_LEDGER_FIELD_COPY.label),
    ).toBeDisabled();
  },
};

/**
 * A move the server refused because the goal's ledger has a record that can't
 * be read, which the page didn't know of when the dialog opened.
 */
export const MoveRefused: Story = {
  args: {
    ...WithLedgerChoice.args,
    onSave: () => Promise.reject(new UnreadableLedgerError("ledger-1")),
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      page.getByRole("button", {
        name: EDIT_SAVINGS_GOAL_DIALOG_COPY.editGoalButton,
      }),
    );
    await userEvent.selectOptions(
      await page.findByLabelText(GOAL_LEDGER_FIELD_COPY.label),
      "ledger-2",
    );
    await userEvent.click(
      page.getByRole("button", {
        name: EDIT_SAVINGS_GOAL_DIALOG_COPY.saveButton,
      }),
    );
    await expect(await page.findByRole("alert")).toHaveTextContent(
      EDIT_SAVINGS_GOAL_DIALOG_COPY.unreadableLedgerError,
    );
  },
};

/**
 * A target typed above the cash cap of the ledger picked shows the warning
 * under it; picking a ledger with a higher cap drops it.
 */
export const AboveCashCap: Story = {
  args: {
    ledgers: [
      { cashCap: 10000, id: "ledger-1", name: "Emergency Fund" },
      { cashCap: 2000, id: "ledger-2", name: "Travel" },
    ],
    showTriggerLabel: true,
  },
  play: async ({ canvasElement }) => {
    const page = await typeTarget(canvasElement, "6000");
    const warning = TARGET_CASH_CAP_WARNING_COPY.message({
      cashCap: "$2,000.00",
      ledgerName: "Travel",
    });
    await expect(page.queryByText(warning)).toBeNull();
    await userEvent.selectOptions(
      page.getByLabelText(GOAL_LEDGER_FIELD_COPY.label),
      "ledger-2",
    );
    await expect(page.queryByText(warning)).not.toBeNull();
  },
};

/**
 * On a ledger's goal list the goal can't move: the dialog takes that ledger,
 * and a target typed above its cash cap shows the warning naming it.
 */
export const AboveCashCapOnLedgerPage: Story = {
  args: {
    ledger: { cashCap: 2000, name: "Travel" },
    showTriggerLabel: true,
  },
  play: async ({ canvasElement }) => {
    const page = await typeTarget(canvasElement, "6000");
    await expect(
      page.queryByText(
        TARGET_CASH_CAP_WARNING_COPY.message({
          cashCap: "$2,000.00",
          ledgerName: "Travel",
        }),
      ),
    ).not.toBeNull();
  },
};

/** A goal still new: its "Already saved" (#849) can still change. */
export const AlreadySavedEditable: Story = {
  args: {
    goal: {
      id: "goal-3",
      ledgerId: "ledger-1",
      name: "Trip",
      targetAmount: 2000,
      fundedAmount: 500,
      openingAmount: 500,
      owedAmount: 0,
      priority: 1,
      purchases: [],
      closedPeriods: [],
    },
    loadAlreadySaved: () => Promise.resolve({ freeMoney: 1200 }),
    showTriggerLabel: true,
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", {
        name: EDIT_SAVINGS_GOAL_DIALOG_COPY.editGoalButton,
      }),
    );
    await expect(
      await within(document.body).findByLabelText(
        optionalLabelText(ALREADY_SAVED_FIELD_COPY.label),
      ),
    ).toBeVisible();
  },
};
