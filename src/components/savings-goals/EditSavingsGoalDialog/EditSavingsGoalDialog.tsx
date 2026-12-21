"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";

import {
  alreadySavedError,
  AlreadySavedField,
} from "@/components/savings-goals/AlreadySavedField";
import { EDIT_SAVINGS_GOAL_DIALOG_COPY } from "@/components/savings-goals/copy";
import { editGoalErrors } from "@/components/savings-goals/EditSavingsGoalDialog/edit-goal-errors";
import { TargetOutcomeNote } from "@/components/savings-goals/EditSavingsGoalDialog/TargetOutcomeNote";
import {
  type AlreadySavedLimit,
  useAlreadySaved,
} from "@/components/savings-goals/EditSavingsGoalDialog/use-already-saved";
import { GoalFormField } from "@/components/savings-goals/GoalFormField";
import {
  GoalLedgerField,
  type GoalLedgerLock,
  type GoalLedgerOption,
} from "@/components/savings-goals/GoalLedgerField";
import { TargetCashCapWarning } from "@/components/savings-goals/TargetCashCapWarning";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { FundedSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { UnreadableLedgerError } from "@/lib/unreadable-ledger-error";

export interface EditSavingsGoalData {
  name: string;
  targetAmount: number;
  /** The goal's ledger: its own unless it was moved to another. */
  ledgerId: string;
  /** A changed "Already saved" (#849); $0 removes it. */
  openingAmount?: number;
}

export interface EditSavingsGoalDialogProps {
  /**
   * The cash cap of the goal's ledger, when `ledgers` is left out: a target
   * typed above it shows a warning. With `ledgers`, each ledger's own cap is
   * used instead, so the warning follows the ledger picked.
   */
  cashCap?: number;
  goal: FundedSavingsGoal;
  /**
   * A record in the goal's ledger can't be read, so its funding can't be
   * worked out and the goal can't move.
   */
  isLedgerUnreadable?: boolean;
  /** Ledgers the goal can move to; leave out to keep the goal where it is. */
  ledgers?: GoalLedgerOption[];
  /**
   * Loads, on each opening, how much the goal's "Already saved" (#849) may
   * be, or `undefined` once it can no longer change. Leave out to never
   * offer it.
   */
  loadAlreadySaved?: () => Promise<AlreadySavedLimit | undefined>;
  /** Name the trigger "Edit goal" in words rather than with an icon only. */
  showTriggerLabel?: boolean;
  onSave: (id: string, data: EditSavingsGoalData) => Promise<void>;
}

/** Why the goal can't move to another ledger, if it can't. */
function ledgerLock(
  goal: FundedSavingsGoal,
  isLedgerUnreadable: boolean,
): GoalLedgerLock | undefined {
  if (goal.purchases.length > 0) return "purchases";
  return isLedgerUnreadable ? "unreadable-ledger" : undefined;
}

export function EditSavingsGoalDialog({
  cashCap,
  goal,
  isLedgerUnreadable = false,
  ledgers,
  loadAlreadySaved,
  showTriggerLabel = false,
  onSave,
}: EditSavingsGoalDialogProps) {
  const saved = useAlreadySaved(goal.openingAmount, loadAlreadySaved);
  const [savedError, setSavedError] = useState<string | undefined>();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(goal.name);
  const [ledgerId, setLedgerId] = useState(goal.ledgerId);
  const [targetAmountRaw, setTargetAmountRaw] = useState(
    String(goal.targetAmount),
  );
  const [nameError, setNameError] = useState<string | undefined>();
  const [targetAmountError, setTargetAmountError] = useState<
    string | undefined
  >();
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const nameInputId = `edit-goal-name-${goal.id}`;
  const targetAmountInputId = `edit-goal-target-${goal.id}`;

  const selectedCashCap =
    ledgers === undefined
      ? cashCap
      : ledgers.find((ledger) => ledger.id === ledgerId)?.cashCap;

  const resetForm = () => {
    setName(goal.name);
    setLedgerId(goal.ledgerId);
    setTargetAmountRaw(String(goal.targetAmount));
    setIsSubmitting(false);
    setNameError(undefined);
    setTargetAmountError(undefined);
    setSavedError(undefined);
    setSubmitError(undefined);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && isSubmitting) return;
    // Reset on open as well as close, so the form always starts from the
    // current props (e.g. after a save updates the parent's data).
    resetForm();
    if (nextOpen) saved.start();
    setOpen(nextOpen);
  };

  const handleCancel = () => {
    handleOpenChange(false);
  };

  const handleSubmit = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError(undefined);

    const trimmedName = name.trim();
    const parsedTarget = Number(targetAmountRaw);
    // Never with a move: the goal leaves its opening behind.
    const savedShown = saved.limit !== undefined && ledgerId === goal.ledgerId;
    const errors = editGoalErrors({
      name: trimmedName,
      target: targetAmountRaw,
      alreadySaved:
        savedShown && saved.limit !== undefined
          ? alreadySavedError(saved.amount, parsedTarget, saved.limit.freeMoney)
          : undefined,
    });
    setNameError(errors.name);
    setTargetAmountError(errors.target);
    setSavedError(errors.alreadySaved);
    if (Object.values(errors).some((error) => error !== undefined)) return;

    setIsSubmitting(true);
    try {
      await onSave(goal.id, {
        name: trimmedName,
        targetAmount: parsedTarget,
        ledgerId,
        ...(savedShown && saved.changed
          ? { openingAmount: saved.amount ?? 0 }
          : {}),
      });
      resetForm();
      setOpen(false);
    } catch (error) {
      setSubmitError(
        error instanceof UnreadableLedgerError
          ? EDIT_SAVINGS_GOAL_DIALOG_COPY.unreadableLedgerError
          : EDIT_SAVINGS_GOAL_DIALOG_COPY.submitError,
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          showTriggerLabel ? (
            <Button type="button" variant="outline" />
          ) : (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`${EDIT_SAVINGS_GOAL_DIALOG_COPY.editButton} ${goal.name}`}
            />
          )
        }
      >
        <Pencil aria-hidden="true" />
        {showTriggerLabel && EDIT_SAVINGS_GOAL_DIALOG_COPY.editGoalButton}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{EDIT_SAVINGS_GOAL_DIALOG_COPY.dialogTitle}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          noValidate
          className="flex flex-col gap-4"
        >
          <GoalFormField
            id={nameInputId}
            label={EDIT_SAVINGS_GOAL_DIALOG_COPY.nameLabel}
            type="text"
            value={name}
            onValueChange={setName}
            placeholder={EDIT_SAVINGS_GOAL_DIALOG_COPY.namePlaceholder}
            error={nameError}
          />
          <GoalFormField
            id={targetAmountInputId}
            label={EDIT_SAVINGS_GOAL_DIALOG_COPY.targetAmountLabel}
            aria-describedby={`${targetAmountInputId}-cash-cap`}
            note={
              <TargetCashCapWarning
                cashCap={selectedCashCap}
                id={`${targetAmountInputId}-cash-cap`}
                targetAmount={targetAmountRaw}
              />
            }
            type="number"
            min="0.01"
            step="0.01"
            value={targetAmountRaw}
            onValueChange={setTargetAmountRaw}
            placeholder={EDIT_SAVINGS_GOAL_DIALOG_COPY.targetAmountPlaceholder}
            error={targetAmountError}
          />
          <TargetOutcomeNote goal={goal} targetAmountRaw={targetAmountRaw} />
          {saved.limit !== undefined && ledgerId === goal.ledgerId && (
            <AlreadySavedField
              id={`edit-goal-already-saved-${goal.id}`}
              amount={saved.amount}
              disabled={isSubmitting}
              error={savedError}
              freeMoney={saved.limit.freeMoney}
              onAmountChange={saved.setAmount}
            />
          )}
          {ledgers !== undefined && (
            <GoalLedgerField
              ledgers={ledgers}
              currentLedgerId={goal.ledgerId}
              value={ledgerId}
              lock={ledgerLock(goal, isLedgerUnreadable)}
              onChange={setLedgerId}
            />
          )}
          {submitError !== undefined && (
            <p role="alert" className="text-sm text-destructive">
              {submitError}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleCancel}
              disabled={isSubmitting}
            >
              {EDIT_SAVINGS_GOAL_DIALOG_COPY.cancelButton}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {EDIT_SAVINGS_GOAL_DIALOG_COPY.saveButton}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
