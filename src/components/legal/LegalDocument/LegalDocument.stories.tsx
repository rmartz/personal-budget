import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { LegalDocument } from "@/components/legal/LegalDocument/LegalDocument";

const meta: Meta<typeof LegalDocument> = {
  component: LegalDocument,
  title: "Legal/LegalDocument",
};

export default meta;
type Story = StoryObj<typeof LegalDocument>;

export const Default: Story = {
  args: {
    lastUpdated: "Last updated January 1, 2026",
    sections: [
      { heading: "Paragraphs Only", paragraphs: ["First.", "Second."] },
      {
        heading: "With a List",
        items: ["One thing", "Another thing"],
        paragraphs: ["This section covers:"],
      },
    ],
    summary: "What this page covers.",
    title: "Sample Document",
  },
};
