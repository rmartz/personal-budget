import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { CreditCardList } from "@/components/credit-cards/CreditCardList/CreditCardList";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const meta: Meta<typeof CreditCardList> = {
  title: "CreditCards/CreditCardList",
  component: CreditCardList,
  args: {
    canUpdateBalance: true,
    cards: [],
    currentMonth: "2026-12",
    onDeleteCard: () => undefined,
    onEditCard: () => undefined,
    onUpdateBalance: () => undefined,
  },
};

export default meta;

type Story = StoryObj<typeof CreditCardList>;

export const Empty: Story = {};

export const Loading: Story = { args: { isLoading: true } };

export const LoadError: Story = { args: { hasError: true } };

export const Populated: Story = {
  args: {
    accounts: [
      {
        id: "checking",
        name: "Pursue Checking",
        tier: ReconciliationAccountTier.ShortTerm,
      },
    ],
    // Rewards Card has this month's balances, a total above its statement,
    // a paying account and a due day. Store card has only last month's
    // statement, and is paid from any Everyday account.
    balances: {
      rewards: {
        statementBalance: { amount: 640, month: "2026-12" },
        totalBalance: { amount: 915.5, month: "2026-12" },
      },
      store: { statementBalance: { amount: 80, month: "2026-11" } },
    },
    cards: [
      {
        dueDay: 15,
        id: "rewards",
        name: "Rewards Card",
        payingAccountId: "checking",
      },
      { id: "store", name: "Store card" },
    ],
    // Rewards Card has this month's balances (Update); Store card hasn't
    // (Record).
    recordedCardIds: new Set(["rewards"]),
  },
};

/** A statement two months old is faded, with a note naming its month. */
export const StaleBalance: Story = {
  args: {
    ...Populated.args,
    balances: {
      rewards: { statementBalance: { amount: 640, month: "2026-09" } },
    },
  },
};

export const BalancesUnavailable: Story = {
  args: { ...Populated.args, balances: "unavailable" },
};
