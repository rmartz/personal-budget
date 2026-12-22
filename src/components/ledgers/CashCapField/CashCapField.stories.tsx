import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { CashCapField } from "@/components/ledgers/CashCapField/CashCapField";
import { CASH_CAP_FIELD_COPY } from "@/components/ledgers/CashCapField/CashCapField.copy";

const meta: Meta<typeof CashCapField> = {
  component: CashCapField,
  title: "Ledgers/CashCapField",
  args: {
    id: "cash-cap",
    raw: "",
    error: undefined,
    onRawChange: () => undefined,
  },
};

export default meta;
type Story = StoryObj<typeof CashCapField>;

export const Empty: Story = {};

export const Entered: Story = { args: { raw: "5000" } };

export const Invalid: Story = {
  args: { raw: "0", error: CASH_CAP_FIELD_COPY.invalid },
};
