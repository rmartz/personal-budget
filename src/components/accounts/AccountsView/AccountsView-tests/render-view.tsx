import { render } from "@testing-library/react";

import {
  AccountsView,
  type AccountsViewProps,
} from "@/components/accounts/AccountsView";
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

export function renderView(props: Partial<AccountsViewProps> = {}) {
  return render(
    <AccountsView
      accounts={[]}
      balances={{}}
      currentMonth="2026-12"
      onAddAccount={() => undefined}
      onAddCreditCard={() => undefined}
      onDeleteAccount={() => undefined}
      onEditAccount={() => undefined}
      onPrimaryAccountChange={() => Promise.resolve()}
      onUpdateBalance={() => undefined}
      {...props}
    />,
  );
}
