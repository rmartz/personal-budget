import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { POSTURE_CARD_COPY } from "@/components/investments/copy";
import { PostureCard } from "@/components/investments/PostureCard";
import { Posture } from "@/lib/firebase/schema/investments";

const meta: Meta<typeof PostureCard> = {
  component: PostureCard,
  title: "Investments/PostureCard",
  args: { onPostureChange: () => undefined },
};

export default meta;
type Story = StoryObj<typeof PostureCard>;

export const Conservative: Story = {
  args: { posture: Posture.Conservative },
};

export const Balanced: Story = {
  args: { posture: Posture.Balanced },
};

export const Aggressive: Story = {
  args: { posture: Posture.Aggressive },
};

export const Expanded: Story = {
  args: { defaultExpanded: true, posture: Posture.Balanced },
};

export const ExpandedWithTrades: Story = {
  args: {
    defaultExpanded: true,
    posture: Posture.Balanced,
    tradeByPosture: {
      [Posture.Aggressive]: 500,
      [Posture.Balanced]: 0,
      [Posture.Conservative]: -200,
    },
  },
};

/** Cash is short, so every posture sells the same and the note says why. */
export const CashShort: Story = {
  args: {
    cashShort: true,
    posture: Posture.Balanced,
    tradeByPosture: {
      [Posture.Aggressive]: -4490,
      [Posture.Balanced]: -4490,
      [Posture.Conservative]: -4490,
    },
  },
};

export const Saving: Story = {
  args: { defaultExpanded: true, isSaving: true, posture: Posture.Balanced },
};

export const SaveFailed: Story = {
  args: {
    defaultExpanded: true,
    error: POSTURE_CARD_COPY.saveError,
    posture: Posture.Balanced,
  },
};
