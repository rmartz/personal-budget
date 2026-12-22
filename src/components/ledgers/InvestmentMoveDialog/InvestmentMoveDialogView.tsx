"use client";

import { TriangleAlert } from "lucide-react";
import { useId } from "react";

import {
  amountFromText,
  CurrencyInput,
  textFromAmount,
} from "@/components/currency-input";
import { FieldLabel } from "@/components/field-label/FieldLabel";
import { INVESTMENT_MOVE_DIALOG_COPY as COPY } from "@/components/ledgers/InvestmentMoveDialog/InvestmentMoveDialog.copy";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { InvestmentMoveDirection } from "@/lib/ledgers/investment-move";

export interface InvestmentMoveDialogViewProps {
  open: boolean;
  onClose: () => void;
  isSubmitting: boolean;
  direction: InvestmentMoveDirection;
  onDirectionChange: (value: InvestmentMoveDirection) => void;
  date: string;
  onDateChange: (value: string) => void;
  amount: string;
  onAmountChange: (value: string) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  /** What there is to move on the date, formatted; undefined while unknown. */
  available: string | undefined;
  dateError?: string | undefined;
  amountError: string | undefined;
  /** Warns that the amount is more than is available; never blocks saving. */
  amountWarning?: string | undefined;
  onAmountBlur?: () => void;
  submitError: string | undefined;
  onSubmit: () => void;
  /** Editing a saved move (#1154) rather than adding one. */
  isEditing?: boolean;
}

export function InvestmentMoveDialogView({
  open,
  onClose,
  isSubmitting,
  direction,
  onDirectionChange,
  date,
  onDateChange,
  amount,
  onAmountChange,
  description,
  onDescriptionChange,
  available,
  isEditing = false,
  dateError,
  amountError,
  amountWarning,
  onAmountBlur,
  submitError,
  onSubmit,
}: InvestmentMoveDialogViewProps) {
  const baseId = useId();
  const directionId = `${baseId}-direction`;
  const dateInputId = `${baseId}-date`;
  const dateErrorId = `${baseId}-date-error`;
  const amountInputId = `${baseId}-amount`;
  const amountHelpId = `${baseId}-amount-help`;
  const descriptionInputId = `${baseId}-description`;
  const defaultDescription =
    direction === "toCash"
      ? COPY.defaultDescriptionToCash
      : COPY.defaultDescriptionToInvestments;

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen: boolean) => {
        if (!isOpen && isSubmitting) return;
        if (!isOpen) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEditing ? COPY.editTitle : COPY.title}</DialogTitle>
          <DialogDescription>{COPY.hint}</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
          noValidate
        >
          <div className="flex flex-col gap-4 py-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={directionId}>{COPY.directionLabel}</Label>
              <Select
                id={directionId}
                value={direction}
                onChange={(e) => {
                  onDirectionChange(
                    e.target.value === "toCash" ? "toCash" : "toInvestments",
                  );
                }}
              >
                <option value="toInvestments">
                  {COPY.directionToInvestments}
                </option>
                <option value="toCash">{COPY.directionToCash}</option>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={dateInputId}>{COPY.dateLabel}</Label>
              <Input
                id={dateInputId}
                type="date"
                value={date}
                aria-invalid={dateError !== undefined}
                aria-describedby={dateError ? dateErrorId : undefined}
                onChange={(e) => {
                  onDateChange(e.target.value);
                }}
              />
              {dateError !== undefined && (
                <p
                  id={dateErrorId}
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {dateError}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={amountInputId}>{COPY.amountLabel}</Label>
              <CurrencyInput
                id={amountInputId}
                nonNegative
                amount={amountFromText(amount)}
                onAmountChange={(next) => {
                  onAmountChange(textFromAmount(next));
                }}
                onBlur={onAmountBlur}
                aria-invalid={amountError !== undefined}
                aria-describedby={amountHelpId}
              />
              {amountError !== undefined ? (
                <p
                  id={amountHelpId}
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {amountError}
                </p>
              ) : amountWarning !== undefined ? (
                <p
                  id={amountHelpId}
                  role="status"
                  className="flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-400"
                >
                  <TriangleAlert
                    aria-hidden="true"
                    className="mt-px size-3.5 shrink-0"
                  />
                  <span>{amountWarning}</span>
                </p>
              ) : (
                available !== undefined && (
                  <p
                    id={amountHelpId}
                    className="text-xs text-muted-foreground"
                  >
                    {COPY.available(available)}
                  </p>
                )
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <FieldLabel htmlFor={descriptionInputId} optional>
                {COPY.descriptionLabel}
              </FieldLabel>
              <Input
                id={descriptionInputId}
                type="text"
                value={description}
                onChange={(e) => {
                  onDescriptionChange(e.target.value);
                }}
                placeholder={defaultDescription}
              />
            </div>
            {submitError !== undefined && (
              <p role="alert" className="text-xs text-destructive">
                {submitError}
              </p>
            )}
          </div>
          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              {COPY.cancelButton}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? isEditing
                  ? COPY.editSubmittingButton
                  : COPY.submittingButton
                : isEditing
                  ? COPY.editSubmitButton
                  : COPY.submitButton}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
