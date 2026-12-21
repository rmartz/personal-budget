import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { AnnuityCardTabs } from "@/components/annuities/AnnuityCardTabs";
import { AnnuityMonthlyMode } from "@/lib/firebase/schema/annuities";

const meta: Meta<typeof AnnuityCardTabs> = {
  args: {
    onDelete: fn(),
    onEdit: fn(),
    onSelect: fn(),
    onTabChange: fn(),
  },
  component: AnnuityCardTabs,
  title: "Annuities/AnnuityCardTabs",
};

export default meta;
type Story = StoryObj<typeof AnnuityCardTabs>;

const webflix = {
  durationMonths: undefined,
  id: "webflix",
  monthlyAmount: 15.49,
  monthlyMode: AnnuityMonthlyMode.Flat,
  name: "Webflix",
  startDate: new Date(2024, 0, 1),
};

const phonePlan = {
  durationMonths: 12,
  id: "phone-plan",
  monthlyAmount: 35,
  monthlyMode: AnnuityMonthlyMode.Flat,
  name: "Phone Plan",
  startDate: new Date(2020, 0, 1),
};

export const ActiveTab: Story = {
  args: {
    activeAnnuities: [webflix],
    finishedAnnuities: [phonePlan],
    selectedId: "webflix",
    tab: "active",
  },
};

export const FinishedTab: Story = {
  args: {
    activeAnnuities: [webflix],
    finishedAnnuities: [phonePlan],
    selectedId: "phone-plan",
    tab: "finished",
  },
};

export const NoneFinished: Story = {
  args: {
    activeAnnuities: [webflix],
    finishedAnnuities: [],
    tab: "finished",
  },
};

export const AllFinished: Story = {
  args: {
    activeAnnuities: [],
    finishedAnnuities: [phonePlan],
    tab: "active",
  },
};
