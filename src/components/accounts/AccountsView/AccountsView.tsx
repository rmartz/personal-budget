"use client";

import { useState } from "react";

import { accountTypeCounts } from "@/components/accounts/account-type-counts";
import {
  type AccountBalances,
  accountRowFigures,
} from "@/components/accounts/AccountsView/account-row-figures";
import { AccountRow } from "@/components/accounts/AccountsView/AccountRow";
import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { PrimaryAccountDialog } from "@/components/accounts/PrimaryAccountDialog";
import {
  PRIMARY_ACCOUNT_LINE_COPY,
  PrimaryAccountLine,
} from "@/components/accounts/PrimaryAccountLine";
import { SetupSummaryRow } from "@/components/accounts/SetupSummaryRow";
import { PageBreadcrumb } from "@/components/breadcrumb/PageBreadcrumb";
import { SectionHeader } from "@/components/section-header/SectionHeader";
import { useSwipeOpenRow } from "@/components/swipe-reveal/SwipeReveal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { payingAccounts } from "@/lib/expenses/paid-from";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { PrimaryPick } from "@/lib/reconciliation/primary-pick";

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
  /**
   * The account Reconcile moves money through this month (#1212): the pinned
   * one, else Reconcile's pick from this month's figures; undefined until
   * Reconcile can pick.
   */
  primary?: PrimaryPick;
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
  primary,
  recordedAccountIds = NONE_RECORDED,
}: AccountsViewProps) {
  const typeCounts = accountTypeCounts(accounts);
  const everyday = payingAccounts(accounts);
  // The Primary label shows from the first Everyday Account, so its meaning
  // never changes; choosing one only makes sense once there are two. With one,
  // that account is the Primary whether or not Reconcile has run.
  const canChoosePrimary = everyday.length > 1;
  // With no Everyday Account there is no Primary to show: the label says it
  // pays Everyday Expenses.
  const primaryAccountId =
    everyday.length === 1
      ? everyday[0]?.id
      : everyday.find((a) => a.id === primary?.accountId)?.id;
  const [isChangingPrimary, setIsChangingPrimary] = useState(false);
  const swipeRow = useSwipeOpenRow();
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
        {/* The description wraps beside the buttons, until the page is too
            narrow for both. */}
        <div className="min-w-0 flex-[1_1_18rem]">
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
                  <AccountRow
                    key={account.id}
                    account={account}
                    canUpdateBalance={canUpdateBalance}
                    figures={accountRowFigures({
                      account,
                      balances,
                      currentMonth,
                    })}
                    isRecorded={recordedAccountIds.has(account.id)}
                    onDelete={() => {
                      onDeleteAccount(account);
                    }}
                    onEdit={() => {
                      onEditAccount(account);
                    }}
                    onUpdateBalance={() => {
                      onUpdateBalance(account);
                    }}
                    swipe={swipeRow(account.id)}
                  >
                    {primaryAccountId === account.id && (
                      <PrimaryAccountLine
                        accountId={account.id}
                        accountName={account.name}
                        inferred={primary?.inferred ?? true}
                        onChange={() => {
                          setIsChangingPrimary(true);
                        }}
                        onPrimaryAccountChange={onPrimaryAccountChange}
                        showsControls={canChoosePrimary}
                      />
                    )}
                  </AccountRow>
                ))}
              </ul>
            </Card>
          )}

          {canChoosePrimary && primary === undefined && (
            <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {PRIMARY_ACCOUNT_LINE_COPY.notYetPicked}
              <Button
                type="button"
                variant="link"
                size="xs"
                aria-label={PRIMARY_ACCOUNT_LINE_COPY.changeAriaLabel}
                onClick={() => {
                  setIsChangingPrimary(true);
                }}
              >
                {PRIMARY_ACCOUNT_LINE_COPY.changeButton}
              </Button>
            </p>
          )}

          {isChangingPrimary && (
            <PrimaryAccountDialog
              candidates={everyday}
              chosenAccountId={chosenPrimaryAccountId}
              onClose={() => {
                setIsChangingPrimary(false);
              }}
              onPrimaryAccountChange={onPrimaryAccountChange}
            />
          )}
        </section>
      )}
    </div>
  );
}
