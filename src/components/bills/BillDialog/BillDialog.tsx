"use client";

import { useId, useState } from "react";

import { BillDeleteDialog } from "@/components/bills/BillDeleteDialog";
import { monthEndDueDay } from "@/components/bills/BillDialog/bill-form-schedule";
import { BillAdvancedFields } from "@/components/bills/BillDialog/BillAdvancedFields";
import { BILL_DIALOG_COPY as COPY } from "@/components/bills/BillDialog/BillDialog.copy";
import { BillDialogFooter } from "@/components/bills/BillDialog/BillDialogFooter";
import {
  type BillLedgerChoice,
  BillLedgerField,
} from "@/components/bills/BillDialog/BillLedgerField";
import { BillNameAmountFields } from "@/components/bills/BillDialog/BillNameAmountFields";
import {
  BillNextDueField,
  nextDueFieldId,
} from "@/components/bills/BillDialog/BillNextDueField";
import { BillScheduleFields } from "@/components/bills/BillDialog/BillScheduleFields";
import { useBillForm } from "@/components/bills/BillDialog/use-bill-form";
import { fundingText } from "@/components/bills/funding-text";
import { NoteSlot } from "@/components/note-slot/NoteSlot";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { BillInput, NewBillInput } from "@/lib/bills/bill-input";
import type { ProjectedFrom } from "@/lib/bills/edit-projection";
import { isCalendarDay } from "@/lib/dates";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

export interface BillDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The Bill being edited; leave it out to add one. */
  bill?: BillInput;
  /**
   * When editing: what its "About … a month" projects from this month on,
   * for the schedule and amount in the form (`projectedFromAfterEdit`).
   */
  projectedFrom?: ProjectedFrom;
  /** When editing: its payments not posted yet that the user has edited. */
  editedUpcomingCount?: number;
  /**
   * When adding: the Ledger's free money, which "Already set aside" defaults
   * from and can't pass. Leave it out while the Ledger is still being read.
   */
  freeMoney?: number;
  /** Undefined until they load; "Paid from" waits for them. */
  accounts: ReconciliationAccount[] | undefined;
  cards: CreditCard[] | undefined;
  /** When adding away from a Ledger's page: the choice of its Ledger. */
  ledgerChoice?: BillLedgerChoice;
  /** When editing: deletes the Bill, once its confirmation is accepted. */
  onDelete?: () => void;
  /** Saves the Bill; `setAside` is $0 on an edit. */
  onSubmit: (input: NewBillInput) => Promise<void>;
}

/**
 * Adds a Bill to a Ledger, or edits one (#1291): its name, amount, schedule
 * and what pays it, and on a new one what is already set aside. The form
 * says what the Ledger will collect for it each month, from the funding
 * projection (design section 4a).
 */
export function BillDialog({
  open,
  onOpenChange,
  bill,
  projectedFrom,
  editedUpcomingCount = 0,
  freeMoney,
  accounts,
  cards,
  ledgerChoice,
  onDelete,
  onSubmit,
}: BillDialogProps) {
  const isEdit = bill !== undefined;
  const baseId = useId();
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const {
    defaultDue,
    errors,
    form,
    handleOpenChange,
    handleSubmit,
    hint,
    isSubmitting,
    replans,
    setAside,
    submitError,
    touchSetAside,
    update,
  } = useBillForm({
    bill,
    editedUpcomingCount,
    freeMoney,
    lacksLedger:
      ledgerChoice !== undefined && ledgerChoice.ledgerId === undefined,
    onOpenChange,
    onSubmit,
    open,
    projectedFrom,
  });

  // Most Bills are monthly, and leave it alone (#1349).
  const isMonthly = form.repeat === "month";
  const monthEndDay = monthEndDueDay(form);
  const nextDueField = (
    <BillNextDueField
      idPrefix={baseId}
      firstDue={form.firstDue}
      defaultFirstDue={defaultDue}
      monthEndDay={monthEndDay}
      error={errors.firstDue}
      onFirstDueChange={(firstDue) => {
        update({ firstDue });
      }}
    />
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? COPY.editTitle : COPY.newTitle}</DialogTitle>
          {!isEdit && (
            <DialogDescription>{COPY.newDescription}</DialogDescription>
          )}
        </DialogHeader>
        <form
          noValidate
          className="flex flex-col gap-4 py-2"
          onSubmit={(e) => {
            e.preventDefault();
            const nextDue = e.currentTarget.elements.namedItem(
              nextDueFieldId(baseId),
            );
            void handleSubmit(
              nextDue instanceof HTMLInputElement && nextDue.validity.badInput,
            );
          }}
        >
          {ledgerChoice !== undefined && (
            <BillLedgerField
              {...ledgerChoice}
              id={`${baseId}-ledger`}
              error={errors.ledger}
              onLedgerIdChange={(ledgerId) => {
                // Its errors may stand for the other Ledger's free money.
                update({});
                ledgerChoice.onLedgerIdChange(ledgerId);
              }}
            />
          )}
          <BillNameAmountFields
            idPrefix={baseId}
            name={form.name}
            amount={form.amount}
            isFixed={form.isFixed}
            nameError={errors.name}
            amountError={errors.amount}
            onNameChange={(name) => {
              update({ name });
            }}
            onAmountChange={(amount) => {
              update({ amount });
            }}
            onIsFixedChange={(isFixed) => {
              update({ isFixed });
            }}
          />
          <BillScheduleFields
            idPrefix={baseId}
            repeat={form.repeat}
            firstDue={form.firstDue}
            secondDay={form.secondDay}
            secondDayError={errors.secondDay}
            onRepeatChange={(repeat) => {
              update({ repeat });
            }}
            onSecondDayChange={(secondDay) => {
              update({ secondDay });
            }}
          >
            {!isMonthly && nextDueField}
          </BillScheduleFields>
          <BillAdvancedFields
            idPrefix={baseId}
            nextDueField={isMonthly ? nextDueField : undefined}
            nextDue={isCalendarDay(form.firstDue) ? form.firstDue : defaultDue}
            nextDueError={errors.firstDue}
            monthEndDay={monthEndDay}
            hasSetAside={!isEdit}
            setAside={setAside}
            setAsideError={errors.setAside}
            onSetAsideChange={(text) => {
              touchSetAside();
              update({ setAside: text });
            }}
            accounts={accounts}
            cards={cards}
            paidFrom={form.paidFrom}
            onPaidFromChange={(paidFrom) => {
              update({ paidFrom });
            }}
          />
          {/* After every field it depends on, so it never moves one being
              filled in. */}
          <NoteSlot>
            {hint !== undefined && (
              <p role="status" className="text-xs text-muted-foreground">
                {fundingText(hint)}
              </p>
            )}
            {replans !== undefined && (
              <p role="status" className="text-xs text-muted-foreground">
                {COPY.replansPayments({ edited: replans })}
              </p>
            )}
            {submitError !== undefined && (
              <p role="alert" className="text-xs text-destructive">
                {submitError}
              </p>
            )}
          </NoteSlot>
          <BillDialogFooter
            isEdit={isEdit}
            isSubmitting={isSubmitting}
            onCancel={() => {
              handleOpenChange(false);
            }}
            onDelete={
              onDelete &&
              (() => {
                setIsConfirmingDelete(true);
              })
            }
          />
        </form>
        {/* Inside this dialog, so cancelling it returns to the form as it
            was left. */}
        {onDelete !== undefined && (
          <BillDeleteDialog
            open={isConfirmingDelete}
            onConfirm={() => {
              setIsConfirmingDelete(false);
              handleOpenChange(false);
              onDelete();
            }}
            onOpenChange={setIsConfirmingDelete}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
