import { vi } from "vitest";

import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";

export function makeAccount(
  overrides: Partial<ReconciliationAccount> = {},
): ReconciliationAccount {
  return {
    id: "account-1",
    name: "Pursue Checking",
    tier: ReconciliationAccountTier.ShortTerm,
    ...overrides,
  };
}

export const baseProps = {
  accounts: [],
  accountBalances: {},
  onAccountBalanceChange: vi.fn(),
  onAccountBalanceReenter: vi.fn(),
  today: "2026-12-10",
};
