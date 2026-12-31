import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { showSaveFailureToast } from "@/components/reconcile/save-failure-toast";
import { SAVE_FAILURE_TOAST_COPY as COPY } from "@/components/reconcile/save-failure-toast.copy";
import { Toaster } from "@/components/ui/sonner";

const meta: Meta<typeof Toaster> = {
  component: Toaster,
  title: "Reconcile/SaveFailureToast",
};

export default meta;
type Story = StoryObj<typeof Toaster>;

export const OneMonth: Story = {
  play: () => {
    showSaveFailureToast(
      COPY.monthFailed({ month: "March 2026" }),
      () => undefined,
    );
  },
};

export const BillPayment: Story = {
  play: () => {
    showSaveFailureToast(
      COPY.billPaymentFailed({ day: "Dec 20", name: "Electric" }),
      () => undefined,
    );
  },
};

export const TwoMonths: Story = {
  play: () => {
    showSaveFailureToast(
      COPY.monthFailed({ month: "February 2026" }),
      () => undefined,
    );
    showSaveFailureToast(
      COPY.monthFailed({ month: "March 2026" }),
      () => undefined,
    );
  },
};
