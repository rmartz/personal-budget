"use client";

import { useId, useState } from "react";

import { GOAL_KIND_FIELD_COPY as COPY } from "@/components/savings-goals/GoalKindField/GoalKindField.copy";
import {
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogPopup,
  AlertDialogPortal,
  AlertDialogRoot,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { SavingsGoalKind } from "@/lib/firebase/schema/savings-goals";

export interface GoalKindFieldProps {
  value: SavingsGoalKind;
  onChange: (kind: SavingsGoalKind) => void;
  disabled?: boolean;
  /**
   * The goal has purchases, so several purchases can't be undone: switching to
   * it asks first.
   */
  confirmMulti?: boolean;
  /**
   * The goal has several purchases, so it can't go back to one: the toggle is
   * disabled and says why.
   */
  singleLocked?: boolean;
}

/** Whether a goal is paid for in one purchase or several. */
export function GoalKindField({
  value,
  onChange,
  disabled = false,
  confirmMulti = false,
  singleLocked = false,
}: GoalKindFieldProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const hintId = `${id}-hint`;
  const [confirmOpen, setConfirmOpen] = useState(false);
  const hint =
    value === "multi"
      ? singleLocked
        ? COPY.singleLockedHint
        : COPY.multiHint
      : COPY.singleHint;

  return (
    <div className="flex flex-col gap-1.5">
      <span id={labelId} className="text-sm leading-none font-medium">
        {COPY.label}
      </span>
      <ToggleGroup
        aria-labelledby={labelId}
        aria-describedby={hintId}
        value={[value]}
        disabled={disabled || singleLocked}
        onValueChange={([kind]) => {
          // Pressing the kind already chosen would leave none: keep it.
          if (kind !== "single" && kind !== "multi") return;
          if (kind === "multi" && confirmMulti) {
            setConfirmOpen(true);
            return;
          }
          onChange(kind);
        }}
      >
        <ToggleGroupItem value="single">{COPY.singleOption}</ToggleGroupItem>
        <ToggleGroupItem value="multi">{COPY.multiOption}</ToggleGroupItem>
      </ToggleGroup>
      <p id={hintId} className="text-xs text-muted-foreground">
        {hint}
      </p>
      <AlertDialogRoot open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogPortal>
          <AlertDialogBackdrop />
          <AlertDialogPopup>
            <AlertDialogTitle>{COPY.confirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {COPY.confirmDescription}
            </AlertDialogDescription>
            <div className="mt-6 flex justify-end gap-3">
              <AlertDialogClose>{COPY.confirmCancelButton}</AlertDialogClose>
              <Button
                onClick={() => {
                  setConfirmOpen(false);
                  onChange("multi");
                }}
              >
                {COPY.confirmButton}
              </Button>
            </div>
          </AlertDialogPopup>
        </AlertDialogPortal>
      </AlertDialogRoot>
    </div>
  );
}
