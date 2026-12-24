"use client";

import { accountTypeCounts } from "@/components/accounts/account-type-counts";
import {
  type AccountBalances,
  accountRowFigures,
} from "@/components/accounts/AccountsView/account-row-figures";
import { AccountDetail } from "@/components/accounts/AccountsView/AccountDetail";
import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { PrimaryAccountField } from "@/components/accounts/PrimaryAccountField";
import { SetupSummaryRow } from "@/components/accounts/SetupSummaryRow";
import { PageBreadcrumb } from "@/components/breadcrumb/PageBreadcrumb";
import { SectionHeader } from "@/components/section-header/SectionHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { payingAccounts } from "@/lib/expenses/paid-from";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

export interface AccountsViewProps {
  accounts: ReconciliationAccount[];
  /**
   * This month's stored balances are loaded, so Update balance can open with
   * them filled in.
   */
  canUpdateBalance?: boolean;
  /** Each account's latest balance; undefined while loading, "unavailable" on failure. */
  balances: AccountBalances;
  /** The Primary account chosen on this page (#1212); undefined lets Reconcile pick. */
  chosenPrimaryAccountId?: string;
  /** The user's current month, `YYYY-MM`. */
  currentMonth: string;
  /** The accounts subscription failed. */
  hasError?: boolean;
  /** The accounts are still loading. */
  isLoading?: boolean;
  onAddAccount: () => void;
  /** Opens Add credit card, whose button sits beside Add account (#1079). */
  onAddCreditCard: () => void;
  onDeleteAccount: (account: ReconciliationAccount) => void;
  onEditAccount: (account: ReconciliationAccount) => void;
  /** Saves the chosen Primary account; undefined clears it. */
  onPrimaryAccountChange: (accountId: string | undefined) => Promise<void>;
  /** Opens this month's balance for the account (#993). */
  onUpdateBalance: (account: ReconciliationAccount) => void;
  /** The accounts with a balance recorded this month, which Update it. */
  recordedAccountIds?: ReadonlySet<string>;
}

const NONE_RECORDED: ReadonlySet<string> = new Set();

export function AccountsView({
  accounts,
  balances,
  canUpdateBalance = false,
  chosenPrimaryAccountId,
  currentMonth,
  hasError = false,
  isLoading = false,
  onAddAccount,
  onAddCreditCard,
  onDeleteAccount,
  onEditAccount,
  onPrimaryAccountChange,
  onUpdateBalance,
  recordedAccountIds = NONE_RECORDED,
}: AccountsViewProps) {
  const typeCounts = accountTypeCounts(accounts);
  const hasEveryday = payingAccounts(accounts).length > 0;
  const isReady = !isLoading && !hasError;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8">
      <PageBreadcrumb current={ACCOUNTS_PAGE_COPY.title} />
      <SectionHeader
        actions={
          <>
            <Button variant="outline" size="sm" onClick={onAddCreditCard}>
              {ACCOUNTS_PAGE_COPY.addCreditCardButton}
            </Button>
            {/* The page's main action, so it stays primary (#1112 UAT). */}
            <Button size="sm" onClick={onAddAccount}>
              {ACCOUNTS_PAGE_COPY.addAccountButton}
            </Button>
          </>
        }
      >
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {ACCOUNTS_PAGE_COPY.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {ACCOUNTS_PAGE_COPY.tagline}
          </p>
        </div>
      </SectionHeader>

      {hasError && (
        <p role="alert" className="text-sm text-destructive">
          {ACCOUNTS_PAGE_COPY.loadError}
        </p>
      )}

      {isLoading && !hasError && (
        <p className="text-sm text-muted-foreground">
          {ACCOUNTS_PAGE_COPY.loading}
        </p>
      )}

      {isReady && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xs font-semibold tracking-widest text-muted-foreground">
            {ACCOUNTS_PAGE_COPY.setupSectionHeading}
          </h2>

          <SetupSummaryRow
            label={ACCOUNTS_PAGE_COPY.accountsLabel}
            count={accounts.length}
            sublabel={
              typeCounts.length > 0
                ? ACCOUNTS_PAGE_COPY.accountsSublabel(typeCounts)
                : undefined
            }
          />

          {accounts.length === 0 && (
            <Card className="px-4 py-6 text-center">
              <p className="text-sm font-medium">
                {ACCOUNTS_PAGE_COPY.emptyStateHeading}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {ACCOUNTS_PAGE_COPY.emptyStateBody}
              </p>
            </Card>
          )}

          {accounts.length > 0 && (
            <Card className="overflow-hidden">
              <ul
                aria-label={ACCOUNTS_PAGE_COPY.accountsLabel}
                className="divide-y"
              >
                {accounts.map((account) => (
                  <li
                    key={account.id}
                    className="flex flex-col gap-2 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                  >
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="font-medium break-words">
                        {account.name}
                      </span>
                      <AccountDetail
                        figures={accountRowFigures({
                          account,
                          balances,
                          currentMonth,
                        })}
                        tierLabel={ACCOUNTS_PAGE_COPY.tierLabels[account.tier]}
                      />
                    </div>
                    <div className="flex shrink-0 gap-2 sm:justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={!canUpdateBalance}
                        aria-label={ACCOUNTS_PAGE_COPY.balanceActionAriaLabel({
                          isRecorded: recordedAccountIds.has(account.id),
                          name: account.name,
                        })}
                        onClick={() => {
                          onUpdateBalance(account);
                        }}
                      >
                        {ACCOUNTS_PAGE_COPY.balanceActionButton({
                          isRecorded: recordedAccountIds.has(account.id),
                        })}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={ACCOUNTS_PAGE_COPY.editAriaLabel(
                          account.name,
                        )}
                        onClick={() => {
                          onEditAccount(account);
                        }}
                      >
                        {ACCOUNTS_PAGE_COPY.editButton}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={ACCOUNTS_PAGE_COPY.deleteAriaLabel(
                          account.name,
                        )}
                        onClick={() => {
                          onDeleteAccount(account);
                        }}
                      >
                        {ACCOUNTS_PAGE_COPY.deleteButton}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {hasEveryday && (
            <PrimaryAccountField
              accounts={accounts}
              chosenAccountId={chosenPrimaryAccountId}
              onPrimaryAccountChange={onPrimaryAccountChange}
            />
          )}
        </section>
      )}
    </div>
  );
}
