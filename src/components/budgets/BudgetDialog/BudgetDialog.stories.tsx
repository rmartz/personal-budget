import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import {
  BUDGET_DIALOG_COPY,
  BudgetDialog,
} from "@/components/budgets/BudgetDialog";
import { optionalLabelText } from "@/components/field-label/FieldLabel";
import { TARGET_CASH_CAP_WARNING_COPY } from "@/components/savings-goals/TargetCashCapWarning/TargetCashCapWarning.copy";

const meta = {
  title: "Budgets/BudgetDialog",
  component: BudgetDialog,
  args: {
    open: true,
    onOpenChange: fn(),
    onSubmit: fn(() => Promise.resolve()),
  },
} satisfies Meta<typeof BudgetDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const New: Story = {};

export const Edit: Story = {
  args: {
    budget: { monthlyAmount: 60, name: "Eating Out", targetAmount: 300 },
  },
};

/**
 * A carryover cap below the monthly amount (#1156): it limits only what
 * carries over, so it saves.
 */
export const EditCarryoverCapBelowMonthly: Story = {
  args: {
    budget: { monthlyAmount: 300, name: "Groceries", targetAmount: 100 },
  },
};

/** A budget with no cap (#1082): its cap field is blank. */
export const EditUncapped: Story = {
  args: { budget: { monthlyAmount: 400, name: "Groceries" } },
};

// The dialog renders in a portal, so the play functions look in the body.
async function enterAmounts(canvasElement: HTMLElement) {
  const body = within(canvasElement.ownerDocument.body);
  await userEvent.type(
    body.getByLabelText(BUDGET_DIALOG_COPY.monthlyLabel),
    "60",
  );
  await userEvent.type(
    body.getByLabelText(optionalLabelText(BUDGET_DIALOG_COPY.amountLabel)),
    "300",
  );
  return body;
}

/** The opening note: the cash-cap warning is a live region too, so skip it. */
function openingNote(canvasElement: HTMLElement): HTMLElement | undefined {
  return Array.from(
    canvasElement.ownerDocument.body.querySelectorAll<HTMLElement>(
      '[role="status"]',
    ),
  ).find((region) => !region.id.endsWith("-cash-cap"));
}

/** Free money covers its first month. */
export const NewFunded: Story = {
  args: { freeMoney: 500 },
  play: async ({ canvasElement }) => {
    await enterAmounts(canvasElement);
    await expect(openingNote(canvasElement)?.textContent).toBe(
      BUDGET_DIALOG_COPY.openingFunded("$60.00"),
    );
  },
};

/** Free money covers part of its first month. */
export const NewPartlyFunded: Story = {
  args: { freeMoney: 40 },
  play: async ({ canvasElement }) => {
    await enterAmounts(canvasElement);
    await expect(openingNote(canvasElement)?.textContent).toBe(
      BUDGET_DIALOG_COPY.openingPartlyFunded("$40.00", "$60.00"),
    );
  },
};

/** The ledger has no free money. */
export const NewUnfunded: Story = {
  args: { freeMoney: 0 },
  play: async ({ canvasElement }) => {
    await enterAmounts(canvasElement);
    await expect(openingNote(canvasElement)?.textContent).toBe(
      BUDGET_DIALOG_COPY.openingUnfunded("$60.00"),
    );
  },
};

/** A new budget left with no cap (#1082): it still says what it starts with. */
export const NewUncapped: Story = {
  args: { freeMoney: 500 },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.type(
      body.getByLabelText(BUDGET_DIALOG_COPY.monthlyLabel),
      "60",
    );
    await expect(openingNote(canvasElement)?.textContent).toBe(
      BUDGET_DIALOG_COPY.openingFunded("$60.00"),
    );
  },
};

/** Editing a budget whose cap is above the ledger's cash cap (#1062). */
export const EditAboveCashCap: Story = {
  args: {
    budget: { monthlyAmount: 60, name: "Eating Out", targetAmount: 300 },
    ledger: { cashCap: 250, name: "Dining" },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      await body.findByText(
        TARGET_CASH_CAP_WARNING_COPY.message({
          cashCap: "$250.00",
          ledgerName: "Dining",
        }),
      ),
    ).toBeVisible();
  },
};
