"use client";

import type { ReactNode } from "react";

import { AdvancedSection } from "@/components/advanced-section/AdvancedSection";
import { BILL_DIALOG_COPY as COPY } from "@/components/bills/BillDialog/BillDialog.copy";
import { paidFromChoiceText } from "@/components/bills/paid-from-text";
import { amountFromText } from "@/components/currency-input";
import { ExpensePaidFromField } from "@/components/expenses/ExpensePaidFromField";
import { GoalFormField } from "@/components/savings-goals/GoalFormField";
import {
  type CalendarDay,
  formatCalendarDayNear,
  todayCalendarDay,
} from "@/lib/dates";
import {
  type ExpensePaidFrom,
  hasPaidFromChoice,
} from "@/lib/expenses/paid-from";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { formatCurrency } from "@/lib/formatters";

export interface BillAdvancedFieldsProps {
  idPrefix: string;
  /** A monthly Bill's "Next due" field; any other's is not in here. */
  nextDueField?: ReactNode;
  /** With `nextDueField`: the day it saves, once there is one. */
  nextDue: CalendarDay | undefined;
  nextDueError: string | undefined;
  /** "Already set aside", which only a new Bill has. */
  hasSetAside: boolean;
  setAside: string;
  setAsideError: string | undefined;
  onSetAsideChange: (setAside: string) => void;
  /** Undefined until they load. */
  accounts: ReconciliationAccount[] | undefined;
  cards: CreditCard[] | undefined;
  paidFrom: ExpensePaidFrom;
  onPaidFromChange: (paidFrom: ExpensePaidFrom) => void;
}

/**
 * The Bill dialog's fields that most Bills leave alone (#1349), collapsed
 * over a line that says what they will save. Left out when there is nothing
 * in it, as on an edit with nothing to pay from but the Primary account.
 */
export function BillAdvancedFields({
  idPrefix,
  nextDueField,
  nextDue,
  nextDueError,
  hasSetAside,
  setAside,
  setAsideError,
  onSetAsideChange,
  accounts,
  cards,
  paidFrom,
  onPaidFromChange,
}: BillAdvancedFieldsProps) {
  const isLoaded = accounts !== undefined && cards !== undefined;
  const hasChoice = isLoaded && hasPaidFromChoice(accounts, cards);
  const hasNextDue = nextDueField !== undefined;
  if (!hasNextDue && !hasSetAside && isLoaded && !hasChoice) return null;

  const setAsideAmount = hasSetAside ? (amountFromText(setAside) ?? 0) : 0;
  return (
    <AdvancedSection
      hasValue={false}
      hasError={
        (hasNextDue && nextDueError !== undefined) ||
        (hasSetAside && setAsideError !== undefined)
      }
      summary={COPY.advancedSummary({
        due:
          hasNextDue && nextDue !== undefined
            ? formatCalendarDayNear(nextDue, todayCalendarDay())
            : undefined,
        paidFrom: hasChoice
          ? paidFromChoiceText(paidFrom, accounts, cards)
          : isLoaded
            ? undefined
            : COPY.paidFromLoading,
        setAside:
          setAsideAmount > 0 ? formatCurrency(setAsideAmount) : undefined,
      })}
    >
      {nextDueField}
      {hasSetAside && (
        <GoalFormField
          id={`${idPrefix}-set-aside`}
          label={COPY.setAsideLabel}
          optional
          currency
          emptyIsZero
          value={setAside}
          error={setAsideError}
          onValueChange={onSetAsideChange}
        />
      )}
      <ExpensePaidFromField
        accounts={accounts}
        cards={cards}
        paidFrom={paidFrom}
        onPaidFromChange={onPaidFromChange}
      />
    </AdvancedSection>
  );
}
