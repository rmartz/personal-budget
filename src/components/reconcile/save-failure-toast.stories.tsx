import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { showSaveFailureToast } from "@/components/reconcile/save-failure-toast";
import { Toaster } from "@/components/ui/sonner";

const meta: Meta<typeof Toaster> = {
  component: Toaster,
  title: "Reconcile/SaveFailureToast",
};

export default meta;
type Story = StoryObj<typeof Toaster>;

export const OneMonth: Story = {
  play: () => {
    showSaveFailureToast("March 2026", () => undefined);
  },
};

export const BillPayment: Story = {
  play: () => {
    showSaveFailureToast("Electric on Dec 20", () => undefined);
  },
};

export const TwoMonths: Story = {
  play: () => {
    showSaveFailureToast("February 2026", () => undefined);
    showSaveFailureToast("March 2026", () => undefined);
  },
};
