"use client";

import { useId, useRef, useState } from "react";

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
import { cn } from "@/lib/utils";

export interface GoalKindFieldProps {
  value: SavingsGoalKind;
  onChange: (kind: SavingsGoalKind) => void;
  /** The kind is saving: presses wait for it. */
  saving?: boolean;
  /**
   * The goal has purchases, so several purchases can't be undone: switching to
   * it asks first.
   */
  confirmMulti?: boolean;
  /**
   * Why the goal can't take a single purchase, if it can't: "One purchase" is
   * disabled, and the hint says why. Only a multi-purchase goal is locked: a
   * single-purchase one already has its kind.
   */
  singleLock?: "budget" | "purchases";
}

/** Whether a goal is paid for in one purchase or several. */
export function GoalKindField({
  value,
  onChange,
  saving = false,
  confirmMulti = false,
  singleLock: singleLockProp,
}: GoalKindFieldProps) {
  const singleLock = value === "multi" ? singleLockProp : undefined;
  const id = useId();
  const labelId = `${id}-label`;
  const hintId = `${id}-hint`;
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Focus goes back here when the confirmation closes: the dialog has no
  // trigger of its own, and this stays enabled however the goal is locked.
  const multiRef = useRef<HTMLButtonElement>(null);
  const hint =
    singleLock !== undefined
      ? COPY.singleLockedHint[singleLock]
      : value === "multi"
        ? COPY.multiHint
        : COPY.singleHint;

  return (
    <div className="flex flex-col gap-1.5">
      <span id={labelId} className="text-sm leading-none font-medium">
        {COPY.label}
      </span>
      <ToggleGroup
        aria-labelledby={labelId}
        aria-describedby={hintId}
        aria-busy={saving || undefined}
        className={cn(saving && "opacity-60")}
        value={[value]}
        onValueChange={([kind]) => {
          // Pressing the kind already chosen would leave none: keep it.
          if (saving || (kind !== "single" && kind !== "multi")) return;
          if (kind === "multi" && confirmMulti) {
            setConfirmOpen(true);
            return;
          }
          onChange(kind);
        }}
      >
        {/* While saving, the items stay focusable but say they are unavailable. */}
        <ToggleGroupItem
          value="single"
          disabled={singleLock !== undefined}
          aria-disabled={saving || singleLock !== undefined || undefined}
        >
          {COPY.singleOption}
        </ToggleGroupItem>
        <ToggleGroupItem
          ref={multiRef}
          value="multi"
          aria-disabled={saving || undefined}
        >
          {COPY.multiOption}
        </ToggleGroupItem>
      </ToggleGroup>
      <p id={hintId} className="text-xs text-muted-foreground">
        {hint}
      </p>
      <AlertDialogRoot open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogPortal>
          <AlertDialogBackdrop />
          <AlertDialogPopup finalFocus={multiRef}>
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
