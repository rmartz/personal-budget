"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";

import { BudgetDialog } from "@/components/budgets/BudgetDialog";
import { LedgerDetailView } from "@/components/ledger-detail/LedgerDetailView";
import { LedgerNotFound } from "@/components/ledger-detail/LedgerNotFound";
import { toLoadState } from "@/components/ledger-detail/load-state";
import {
  AddExpenseDialog,
  editedExpenseSpendContext,
  EditTransactionDialog,
  expenseSpendContext,
} from "@/components/ledger-transactions";
import {
  EDIT_TRANSACTION_DIALOG_COPY,
  oneOffChoiceFor,
} from "@/components/ledger-transactions/EditTransactionDialog";
import { goalPickerOptionOf } from "@/components/ledger-transactions/GoalPickerField";
import {
  AddDepositDialog,
  depositDefaultDescriptionFor,
  depositGoalOptionsOf,
} from "@/components/ledgers";
import { InvestmentMoveDialog } from "@/components/ledgers/InvestmentMoveDialog";
import { NewSavingsGoalDialog } from "@/components/savings-goals";
import { useAuth } from "@/hooks/use-auth";
import { useCreateDeposit } from "@/hooks/use-create-deposit";
import { useCreateInvestmentMove } from "@/hooks/use-create-investment-move";
import { useCreateTransaction } from "@/hooks/use-create-transaction";
import { useDeleteSavingsGoal } from "@/hooks/use-delete-savings-goal";
import { useDeleteTransaction } from "@/hooks/use-delete-transaction";
import { useFundedSavingsGoals } from "@/hooks/use-funded-savings-goals";
import { invalidateLedgers, useLedgers } from "@/hooks/use-ledgers";
import { useOpeningFreeMoney } from "@/hooks/use-opening-free-money";
import { useTransactions } from "@/hooks/use-transactions";
import { useUpdateInvestmentMove } from "@/hooks/use-update-investment-move";
import { useUpdateSavingsGoal } from "@/hooks/use-update-savings-goal";
import { useUpdateTransaction } from "@/hooks/use-update-transaction";
import { budgetChoiceFor } from "@/lib/budgets/budget-choice";
import { earmarkChoiceFor } from "@/lib/earmarks/earmark-choice";
import {
  type BudgetLedgerTransaction,
  isInvestmentMove,
  isPlainExpense,
  type NewBudgetLedgerTransaction,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { isGoalOpen } from "@/lib/firebase/schema/savings-goals";
import {
  type InvestmentMoveDirection,
  investmentMoveLimit,
  investmentMoveOf,
} from "@/lib/ledgers/investment-move";
import { postedTransactions } from "@/lib/ledgers/scheduled";
import { scheduledChange } from "@/lib/ledgers/scheduled-change";
import { calculateLedgerBalance } from "@/lib/reconciliation/ledger-balance";
import type { Ledger, UpdateLedgerInput } from "@/lib/types";
import { type BudgetInput, createBudget } from "@/services/budgets";
import { updateLedgerRecord } from "@/services/goal-lifecycle";
import { loadGoalOpening } from "@/services/goal-opening";
import { updateLedger } from "@/services/ledgers";
import { createNewGoal } from "@/services/savings-goals";
import { loadEditableStartingParts } from "@/services/starting-balance";

type DepositInput = Omit<NewBudgetLedgerTransaction, "type">;

export default function LedgerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const uid = user?.uid ?? "";
  const queryClient = useQueryClient();

  const {
    ledgers,
    isLoading: ledgersLoading,
    error: ledgersError,
  } = useLedgers(uid);
  const {
    transactions,
    isLoading: txLoading,
    error: txError,
  } = useTransactions(uid, id);
  const { addExpense, isSubmitting: isExpenseSubmitting } =
    useCreateTransaction(uid, id);
  const { mutateAsync: createDeposit, isPending: isDepositPending } =
    useCreateDeposit(uid, id);
  const { mutate: deleteTransaction } = useDeleteTransaction(uid, id);
  const {
    savingsGoals,
    budgets,
    budgetIds,
    goalEtas,
    available,
    records: goalRecords,
    // Posted only, as the replay that funds a new budget or goal counts them.
    posted: replayedTransactions,
    scheduled,
    postedThrough,
    earmarksFrozenThrough,
    isLoading: goalsLoading,
    error: goalsError,
  } = useFundedSavingsGoals(uid, id);
  const { editGoal, reorderGoal } = useUpdateSavingsGoal(uid, id);
  const { mutate: deleteGoal } = useDeleteSavingsGoal(uid, id);
  const { mutateAsync: updateTransaction, isPending: isUpdatePending } =
    useUpdateTransaction(uid, id);

  const [depositDialogOpen, setDepositDialogOpen] = useState(false);
  const [expenseDialogOpen, setExpenseDialogOpen] = useState(false);
  const [moveDialogOpen, setMoveDialogOpen] = useState(false);
  // When the New Goal dialog opened, while it is open.
  const [goalDialogOpenedAt, setGoalDialogOpenedAt] = useState<
    Date | undefined
  >(undefined);
  // When the Add budget dialog opened, while it is open: the moment its
  // free money preview stands for.
  const [budgetDialogOpenedAt, setBudgetDialogOpenedAt] = useState<
    Date | undefined
  >(undefined);
  const [editingTransaction, setEditingTransaction] = useState<
    BudgetLedgerTransaction | undefined
  >(undefined);

  const budgetLedger = ledgers.find((l) => l.id === id);
  // What the goal and budget dialogs' cash-cap warning names and checks.
  const cashCapLedger =
    budgetLedger === undefined
      ? undefined
      : { cashCap: budgetLedger.cashCap, name: budgetLedger.name };
  // The balance counts posted transactions only; a scheduled one counts from
  // its date, and until then shows in the scheduled change (#1157, #1177).
  const posted = postedTransactions(transactions, postedThrough);
  const ledger: Ledger | undefined = budgetLedger
    ? {
        ...budgetLedger,
        ...calculateLedgerBalance({
          ledger: budgetLedger,
          transactions: posted,
        }),
      }
    : undefined;
  const upcomingChange =
    budgetLedger === undefined
      ? undefined
      : scheduledChange({
          ledger: budgetLedger,
          postedThrough,
          transactions,
        });

  const { mutateAsync: createMove, isPending: isMovePending } =
    useCreateInvestmentMove(uid, id);
  const { mutateAsync: updateMove, isPending: isMoveUpdatePending } =
    useUpdateInvestmentMove(uid, id);
  // What a move could take on `date`, leaving out the move being edited
  // (#1154) so its own amount isn't counted against it.
  const moveLimitFor =
    (excludeId?: string) =>
    (date: string, direction: InvestmentMoveDirection) =>
      budgetLedger === undefined || txLoading || txError !== undefined
        ? undefined
        : investmentMoveLimit(
            budgetLedger,
            transactions.filter((tx) => tx.id !== excludeId),
            date,
            direction,
          );

  const handleAddDeposit = async (data: DepositInput): Promise<void> => {
    await createDeposit(data);
  };

  const handleSaveLedger = async (
    ledgerId: string,
    data: UpdateLedgerInput,
  ): Promise<void> => {
    await updateLedger(ledgerId, data);
    void invalidateLedgers(queryClient, uid);
  };

  const handleAddGoal = (
    name: string,
    targetAmount: number,
    openingAmount?: number,
  ): Promise<void> => createNewGoal(uid, id, name, targetAmount, openingAmount);

  const handleAddBudget = async (data: BudgetInput): Promise<void> => {
    await createBudget(uid, id, data);
  };

  const handleEditBudget = async (
    budgetId: string,
    data: BudgetInput,
  ): Promise<void> => {
    // A blank cap removes it (#1082).
    await updateLedgerRecord(uid, id, budgetId, {
      ...data,
      targetAmount: data.targetAmount ?? null,
    });
  };

  // The budgets an expense can be spent from: the open ones, by priority.
  const openBudgets = budgets
    .filter(isGoalOpen)
    .sort((a, b) => a.priority - b.priority);
  const budgetOptions = openBudgets.map(goalPickerOptionOf);
  // What a spend is checked against: only a ledger read whole (#1217).
  const spendLedger = available === undefined ? undefined : budgetLedger;

  // What a budget created now would start from, and what a goal could start
  // with as "Already saved" (#849), while its dialog is open.
  const freeMoneyInput = {
    available,
    posted: replayedTransactions,
    records: goalRecords,
  };
  const budgetFreeMoney = useOpeningFreeMoney(
    budgetDialogOpenedAt,
    freeMoneyInput,
  );
  const goalFreeMoney = useOpeningFreeMoney(goalDialogOpenedAt, freeMoneyInput);

  const depositGoalOptions = depositGoalOptionsOf(savingsGoals);
  const goalsRead = !goalsLoading && goalsError === undefined;
  if (authLoading || !user) {
    return null;
  }

  // Only a list that loaded without error can say the ledger isn't there.
  const isMissing =
    !ledgersLoading && ledgersError === null && budgetLedger === undefined;

  return isMissing ? (
    <LedgerNotFound />
  ) : (
    <>
      <LedgerDetailView
        ledger={ledger}
        transactions={transactions}
        postedThrough={postedThrough}
        scheduledChange={upcomingChange}
        savingsGoals={savingsGoals}
        goalEtas={goalEtas}
        budgets={budgets}
        budgetIds={budgetIds}
        available={available}
        movedOutThrough={earmarksFrozenThrough}
        // A failed ledgers refetch still leaves the cached ledger to show.
        ledgerState={toLoadState(
          ledgersLoading,
          ledgersError !== null && ledger === undefined,
        )}
        transactionsState={toLoadState(txLoading, txError !== undefined)}
        goalsState={toLoadState(goalsLoading, goalsError !== undefined)}
        onSaveLedger={handleSaveLedger}
        onLoadStarting={(l) => loadEditableStartingParts(uid, l)}
        onAddExpense={() => {
          setExpenseDialogOpen(true);
        }}
        onAddDeposit={() => {
          setDepositDialogOpen(true);
        }}
        onMoveMoney={() => {
          setMoveDialogOpen(true);
        }}
        onAddBudget={() => {
          setBudgetDialogOpenedAt(new Date());
        }}
        onAddGoal={() => {
          setGoalDialogOpenedAt(new Date());
        }}
        onDeleteTransaction={(transactionId, closedGoal) => {
          deleteTransaction({ transactionId, closedGoal });
        }}
        onEditTransaction={(tx) => {
          setEditingTransaction(tx);
        }}
        onDeleteGoal={deleteGoal}
        onEditGoal={editGoal}
        onLoadAlreadySaved={(goal) => loadGoalOpening(uid, goal)}
        onReorderGoal={reorderGoal}
        onEditBudget={handleEditBudget}
      />
      <AddDepositDialog
        open={depositDialogOpen}
        onOpenChange={setDepositDialogOpen}
        onSubmit={handleAddDeposit}
        isSubmitting={isDepositPending}
        ledgerName={ledger?.name}
        goals={depositGoalOptions}
        earmarksFrozenThrough={earmarksFrozenThrough}
      />
      <InvestmentMoveDialog
        open={moveDialogOpen}
        onOpenChange={setMoveDialogOpen}
        onSubmit={async (move) => {
          await createMove(move);
        }}
        isSubmitting={isMovePending}
        limitFor={moveLimitFor()}
      />
      <AddExpenseDialog
        open={expenseDialogOpen}
        onSubmit={addExpense}
        onClose={() => {
          setExpenseDialogOpen(false);
        }}
        isSubmitting={isExpenseSubmitting}
        ledgerName={ledger?.name}
        budgets={budgetOptions}
        {...expenseSpendContext({
          budgets: openBudgets,
          ledger: spendLedger,
          posted: replayedTransactions,
          postedThrough,
          scheduled,
        })}
      />
      <NewSavingsGoalDialog
        freeMoney={goalFreeMoney}
        ledger={cashCapLedger}
        open={goalDialogOpenedAt !== undefined}
        onOpenChange={(open) => {
          if (!open) setGoalDialogOpenedAt(undefined);
        }}
        onSubmit={handleAddGoal}
      />
      <BudgetDialog
        open={budgetDialogOpenedAt !== undefined}
        onOpenChange={(open) => {
          if (!open) setBudgetDialogOpenedAt(undefined);
        }}
        onSubmit={handleAddBudget}
        freeMoney={budgetFreeMoney}
        ledger={cashCapLedger}
      />
      {editingTransaction !== undefined &&
        isInvestmentMove(editingTransaction) && (
          <InvestmentMoveDialog
            open={true}
            onOpenChange={(open) => {
              if (!open) setEditingTransaction(undefined);
            }}
            onSubmit={async (move) => {
              await updateMove({ id: editingTransaction.id, move });
            }}
            isSubmitting={isMoveUpdatePending}
            limitFor={moveLimitFor(editingTransaction.id)}
            initialMove={investmentMoveOf(editingTransaction)}
          />
        )}
      {editingTransaction !== undefined &&
        !isInvestmentMove(editingTransaction) && (
          <EditTransactionDialog
            open={true}
            onOpenChange={(open) => {
              if (!open) setEditingTransaction(undefined);
            }}
            onSubmit={(data) =>
              updateTransaction({ id: editingTransaction.id, data })
            }
            isSubmitting={isUpdatePending}
            initialDate={editingTransaction.date}
            initialAmount={editingTransaction.amount}
            initialDescription={editingTransaction.description}
            initialNotes={editingTransaction.notes}
            // No picker until the goals are read, so the record a transaction
            // names is never shown as gone while they load or after they fail.
            {...budgetChoiceFor(
              goalsRead ? budgetOptions : undefined,
              editingTransaction,
            )}
            {...earmarkChoiceFor(
              goalsRead ? depositGoalOptions : undefined,
              editingTransaction,
              [...savingsGoals, ...budgets],
              EDIT_TRANSACTION_DIALOG_COPY.goalNotInLedgerOption,
            )}
            earmarksFrozenThrough={earmarksFrozenThrough}
            {...depositDefaultDescriptionFor(editingTransaction)}
            {...oneOffChoiceFor(editingTransaction)}
            // An expense says what its edit does past the Ledger's cash and
            // its Budget (#1250); a deposit or a transfer says nothing.
            {...(isPlainExpense(editingTransaction)
              ? editedExpenseSpendContext({
                  excludeId: editingTransaction.id,
                  ledger: spendLedger,
                  posted: replayedTransactions,
                  postedThrough,
                  records: goalRecords,
                  scheduled,
                })
              : {})}
          />
        )}
    </>
  );
}
