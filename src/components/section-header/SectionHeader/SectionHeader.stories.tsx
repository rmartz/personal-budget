import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { SectionHeader } from "@/components/section-header/SectionHeader/SectionHeader";
import { Button } from "@/components/ui/button";

const meta: Meta<typeof SectionHeader> = {
  args: {
    children: (
      <h2 className="text-xl font-semibold tracking-tight">Budgets & Goals</h2>
    ),
  },
  component: SectionHeader,
  title: "Shared/SectionHeader",
};

export default meta;
type Story = StoryObj<typeof SectionHeader>;

export const WithActions: Story = {
  args: {
    actions: (
      <>
        <Button variant="outline">Add budget</Button>
        <Button>Add goal</Button>
      </>
    ),
  },
};

export const HeadingOnly: Story = {};
