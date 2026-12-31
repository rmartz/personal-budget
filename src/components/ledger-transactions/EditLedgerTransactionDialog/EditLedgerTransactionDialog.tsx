"use client";

import {
  editOutcomeContextFor,
  type LedgerOutcomeInput,
} from "@/components/ledger-transactions/edit-outcome";
import {
  EDIT_TRANSACTION_DIALOG_COPY,
  EditTransactionDialog,
  type EditTransactionInput,
  oneOffChoiceFor,
} from "@/components/ledger-transactions/EditTransactionDialog";
import type { GoalPickerOption } from "@/components/ledger-transactions/GoalPickerField";
import { depositDefaultDescriptionFor } from "@/components/ledgers/AddDepositDialog";
import { laterPaymentsFollow } from "@/lib/bills/payment-edit";
import { budgetChoiceFor } from "@/lib/budgets/budget-choice";
import type { CalendarDay } from "@/lib/dates";
import { earmarkChoiceFor } from "@/lib/earmarks/earmark-choice";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";

export interface EditLedgerTransactionDialogProps {
  /**
   * The Budgets an Expense can be spent from. Leave it out until they are
   * read, so the record a transaction names is never shown as gone, and for a
   * Bill's payment, which stays on its Bill.
   */
  budgetOptions?: GoalPickerOption[];
  /** The Goals a deposit can be for; left out as `budgetOptions` is. */
  depositGoalOptions?: GoalPickerOption[];
  /** The Ledger's latest move out (`latestMoveOut`, #991). */
  earmarksFrozenThrough?: CalendarDay;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (data: EditTransactionInput) => Promise<void>;
  /** The Ledger the edit is checked against (#1250, #1264). */
  outcomeInput: LedgerOutcomeInput;
  /** The Ledger's Goals and Budgets, Bills among them, but none deleted. */
  shownRecords: BudgetLedgerSavingsGoal[];
  transaction: BudgetLedgerTransaction;
}

/**
 * Edits one transaction of a Ledger, a Bill's payment included, with all that
 * the Ledger says about it. The Ledger's page and a Bill's own page both use
 * it (#1323), so the same edit reads and saves alike on either. Mount it while
 * it is open. An investment move has its own dialog (`InvestmentMoveDialog`).
 */
export function EditLedgerTransactionDialog({
  budgetOptions,
  depositGoalOptions,
  earmarksFrozenThrough,
  isSubmitting,
  onClose,
  onSubmit,
  outcomeInput,
  shownRecords,
  transaction,
}: EditLedgerTransactionDialogProps) {
  return (
    <EditTransactionDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      onSubmit={onSubmit}
      isSubmitting={isSubmitting}
      initialDate={transaction.date}
      initialAmount={transaction.amount}
      initialDescription={transaction.description}
      initialNotes={transaction.notes}
      {...budgetChoiceFor(budgetOptions, transaction)}
      {...earmarkChoiceFor(
        depositGoalOptions,
        transaction,
        shownRecords,
        EDIT_TRANSACTION_DIALOG_COPY.goalNotInLedgerOption,
      )}
      earmarksFrozenThrough={earmarksFrozenThrough}
      followsBillAmount={laterPaymentsFollow(
        transaction,
        shownRecords.find(({ id }) => id === transaction.goalId),
        [...outcomeInput.posted, ...outcomeInput.scheduled],
      )}
      {...depositDefaultDescriptionFor(transaction)}
      {...oneOffChoiceFor(transaction)}
      {...editOutcomeContextFor(transaction, outcomeInput)}
    />
  );
}
