"use client";

import {
  ArrowLeftRight,
  Gift,
  PiggyBank,
  Receipt,
  Target,
  Wallet,
} from "lucide-react";
import Link from "next/link";

import { LEDGER_TRANSACTION_LIST_COPY as COPY } from "@/components/ledger-transactions/copy";

const NOTE_CLASS =
  "mt-0.5 flex items-center gap-1 text-xs text-muted-foreground";
const ICON_CLASS = "size-3 shrink-0";

export interface LedgerTransactionGoalLink {
  goalId: string;
  /** Absent when the goal isn't among the ledger's goals. */
  goalName?: string;
  /** The goals have loaded and this one isn't among the ledger's goals. */
  isGoalDeleted: boolean;
  /** The goal is a budget: its spending, with no goal page to open. */
  isBudget?: boolean;
  /** A deposit earmarked for the goal (#981), not a purchase. */
  isEarmark?: boolean;
}

interface LedgerTransactionGoalNoteProps {
  /** A Bill's payment (#1291): its budget is the Bill. */
  isBillPayment?: boolean;
  /** Half of a moved goal's funding transfer (`isGoalTransfer`). */
  isGoalTransfer?: boolean;
  /** A one-off deposit (#849), left out of goal projections. */
  isOneOff?: boolean;
  goalLink?: LedgerTransactionGoalLink;
}

/**
 * The goal a ledger row belongs to, under its description: the goal a
 * purchase bought or a deposit is for, the budget spending came from, or
 * the Bill a payment is;
 * or that a deposit is one-off.
 */
export function LedgerTransactionGoalNote({
  isBillPayment = false,
  isGoalTransfer = false,
  isOneOff = false,
  goalLink,
}: LedgerTransactionGoalNoteProps) {
  return (
    <>
      {isOneOff && (
        <span className={NOTE_CLASS}>
          <Gift aria-hidden="true" className={ICON_CLASS} />
          {COPY.oneOffLabel}
        </span>
      )}
      {isGoalTransfer && (
        <span className={NOTE_CLASS}>
          <ArrowLeftRight aria-hidden="true" className={ICON_CLASS} />
          {COPY.goalTransferLabel}
        </span>
      )}
      {goalLink?.isEarmark === true ? (
        goalLink.goalName !== undefined ? (
          <Link
            href={`/goals/${goalLink.goalId}/purchase`}
            className={`${NOTE_CLASS} w-fit underline-offset-4 hover:underline`}
          >
            <PiggyBank aria-hidden="true" className={ICON_CLASS} />
            {COPY.earmarkLinkLabel(goalLink.goalName)}
          </Link>
        ) : (
          // Its goal has moved, been deleted, or not loaded yet: a row's goal
          // is only ever looked up in its own ledger.
          <span className={NOTE_CLASS}>
            <PiggyBank aria-hidden="true" className={ICON_CLASS} />
            {goalLink.isGoalDeleted ? COPY.earmarkGoneLabel : COPY.earmarkLabel}
          </span>
        )
      ) : goalLink !== undefined && isBillPayment ? (
        // Only a Bill's payment has a due day, so it stays the Bill's once
        // the Bill is deleted and no longer among the budgets.
        <span className={NOTE_CLASS}>
          <Receipt aria-hidden="true" className={ICON_CLASS} />
          {goalLink.goalName !== undefined
            ? COPY.billLinkLabel({ name: goalLink.goalName })
            : goalLink.isGoalDeleted
              ? COPY.deletedBillLabel
              : COPY.billPaymentLabel}
        </span>
      ) : goalLink?.isBudget === true ? (
        <span className={NOTE_CLASS}>
          <Wallet aria-hidden="true" className={ICON_CLASS} />
          {goalLink.goalName !== undefined
            ? COPY.budgetLinkLabel(goalLink.goalName)
            : COPY.deletedBudgetLabel}
        </span>
      ) : (
        goalLink !== undefined &&
        (goalLink.goalName !== undefined ? (
          <Link
            href={`/goals/${goalLink.goalId}/purchase`}
            className={`${NOTE_CLASS} w-fit underline-offset-4 hover:underline`}
          >
            <Target aria-hidden="true" className={ICON_CLASS} />
            {COPY.goalLinkLabel(goalLink.goalName)}
          </Link>
        ) : (
          <span className={NOTE_CLASS}>
            <Target aria-hidden="true" className={ICON_CLASS} />
            {goalLink.isGoalDeleted
              ? COPY.deletedGoalLabel
              : COPY.goalPurchaseLabel}
          </span>
        ))
      )}
    </>
  );
}
