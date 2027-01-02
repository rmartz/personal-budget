"use client";

import type { ReactNode } from "react";

import type { AccountRowFigures } from "@/components/accounts/AccountsView/account-row-figures";
import { AccountDetail } from "@/components/accounts/AccountsView/AccountDetail";
import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import {
  editDeleteActions,
  HIDDEN_ON_TOUCH_SCREENS,
  type SwipeOpenRowProps,
  SwipeReveal,
} from "@/components/swipe-reveal/SwipeReveal";
import { Button } from "@/components/ui/button";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

export interface AccountRowProps {
  account: ReconciliationAccount;
  /** This month's stored balances are loaded, so Update balance can open. */
  canUpdateBalance: boolean;
  /** Shown under the account's type and balances: its Primary line. */
  children?: ReactNode;
  figures: AccountRowFigures;
  /** A balance is recorded this month, so the action Updates it. */
  isRecorded: boolean;
  onDelete: () => void;
  onEdit: () => void;
  onUpdateBalance: () => void;
  /** Ties its swipe to the list's open row: one open at a time. */
  swipe: SwipeOpenRowProps;
}

/** One account on Accounts: its name, figures and actions. */
export function AccountRow({
  account,
  canUpdateBalance,
  children,
  figures,
  isRecorded,
  onDelete,
  onEdit,
  onUpdateBalance,
  swipe,
}: AccountRowProps) {
  // On touch screens a left swipe reveals Edit and Delete in place of their
  // buttons. Update balance, the row's everyday action, stays on the row.
  return (
    <li className="alternating-row">
      <SwipeReveal actions={editDeleteActions({ onDelete, onEdit })} {...swipe}>
        <div className="flex flex-col gap-2 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="font-medium break-words">{account.name}</span>
            <AccountDetail
              figures={figures}
              tierLabel={ACCOUNTS_PAGE_COPY.tierLabels[account.tier]}
            />
            {children}
          </div>
          <div className="flex shrink-0 gap-2 sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!canUpdateBalance}
              aria-label={ACCOUNTS_PAGE_COPY.balanceActionAriaLabel({
                isRecorded,
                name: account.name,
              })}
              onClick={onUpdateBalance}
            >
              {ACCOUNTS_PAGE_COPY.balanceActionButton({ isRecorded })}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={HIDDEN_ON_TOUCH_SCREENS}
              aria-label={ACCOUNTS_PAGE_COPY.editAriaLabel(account.name)}
              onClick={onEdit}
            >
              {ACCOUNTS_PAGE_COPY.editButton}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={HIDDEN_ON_TOUCH_SCREENS}
              aria-label={ACCOUNTS_PAGE_COPY.deleteAriaLabel(account.name)}
              onClick={onDelete}
            >
              {ACCOUNTS_PAGE_COPY.deleteButton}
            </Button>
          </div>
        </div>
      </SwipeReveal>
    </li>
  );
}
