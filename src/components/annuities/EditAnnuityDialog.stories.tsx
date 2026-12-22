import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { EDIT_ANNUITY_DIALOG_COPY } from "@/components/annuities/copy";
import { EditAnnuityDialogView } from "@/components/annuities/EditAnnuityDialogView";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

const meta: Meta<typeof EditAnnuityDialogView> = {
  component: EditAnnuityDialogView,
  title: "Annuities/EditAnnuityDialog",
  args: {
    open: true,
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onOpenChange: () => {},
    name: "Car Loan",
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onNameChange: () => {},
    monthlyAmount: "250",
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onMonthlyAmountChange: () => {},
    nameError: undefined,
    monthlyAmountError: undefined,
    submitError: undefined,
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onSubmit: () => {},
    isSubmitting: false,
  },
};

export default meta;
type Story = StoryObj<typeof EditAnnuityDialogView>;

export const Default: Story = {};

export const ValidationErrors: Story = {
  args: {
    nameError: FORM_ERRORS_COPY.requiredField({
      field: EDIT_ANNUITY_DIALOG_COPY.nameLabel,
    }),
    monthlyAmountError: EDIT_ANNUITY_DIALOG_COPY.monthlyAmountInvalidError,
  },
};

export const Submitting: Story = {
  args: {
    isSubmitting: true,
  },
};

export const SubmitError: Story = {
  args: {
    submitError: EDIT_ANNUITY_DIALOG_COPY.submitError,
  },
};
