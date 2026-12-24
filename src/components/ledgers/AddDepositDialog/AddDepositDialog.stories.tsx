import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { OneOffDepositField } from "@/components/ledger-transactions/OneOffDepositField";
import {
  AddDepositDialog,
  AddDepositDialogView,
  type DepositGoalOption,
} from "@/components/ledgers/AddDepositDialog";
import { ADD_DEPOSIT_DIALOG_COPY } from "@/components/ledgers/AddDepositDialog/AddDepositDialog.copy";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

const today = new Date().toISOString().slice(0, 10);

const meta: Meta<typeof AddDepositDialogView> = {
  component: AddDepositDialogView,
  title: "Ledgers/AddDepositDialog",
  args: {
    open: true,
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onClose: () => {},
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onSubmit: () => {},
    isSubmitting: false,
    ledgerName: "Car Maintenance",
    date: today,
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDateChange: () => {},
    amount: "",
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onAmountChange: () => {},
    description: "",
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDescriptionChange: () => {},
    amountError: undefined,
    dateError: undefined,
    submitError: undefined,
  },
};

export default meta;
type Story = StoryObj<typeof AddDepositDialogView>;

export const Empty: Story = {};

/** Before the Ledger's name is known, the title names no Ledger. */
export const WithoutLedgerName: Story = { args: { ledgerName: undefined } };

export const Submitting: Story = {
  args: {
    amount: "150.00",
    description: "Paycheck",
    isSubmitting: true,
  },
};

export const WithValidationErrors: Story = {
  args: {
    amountError: FORM_ERRORS_COPY.requiredField({
      field: ADD_DEPOSIT_DIALOG_COPY.amountLabel,
    }),
  },
};

/** A bonus marked one-off (#849), left out of goal projections. */
export const OneOff: Story = {
  args: {
    amount: "2000.00",
    description: "Year-end bonus",
    oneOffField: (
      <OneOffDepositField checked onCheckedChange={() => undefined} />
    ),
  },
};

const goals: DepositGoalOption[] = [
  { id: "italy", name: "Italy", kind: "goal", leftToFund: 100 },
  { id: "bike", name: "Bike", kind: "goal", leftToFund: 450 },
];

/**
 * In a ledger with open goals: "For" picks one goal, or all of them by
 * priority (#981). Picking Italy for more than $100 shows where the rest goes.
 */
export const ForAGoal: Story = {
  render: () => (
    <AddDepositDialog
      open
      onOpenChange={() => undefined}
      onSubmit={() => Promise.resolve()}
      isSubmitting={false}
      goals={goals}
    />
  ),
};

/** Dated on or before a goal's move out of the ledger (#991). */
export const ForLockedAfterAMove: Story = {
  render: () => (
    <AddDepositDialog
      open
      onOpenChange={() => undefined}
      onSubmit={() => Promise.resolve()}
      isSubmitting={false}
      goals={goals}
      earmarksFrozenThrough="2099-12-31"
    />
  ),
};
