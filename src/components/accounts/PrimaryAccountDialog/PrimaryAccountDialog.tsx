"use client";

import { useState } from "react";

import { PRIMARY_ACCOUNT_DIALOG_COPY as COPY } from "@/components/accounts/PrimaryAccountDialog/PrimaryAccountDialog.copy";
import { Button } from "@/components/ui/button";
import {
  DialogBackdrop,
  DialogDescription,
  DialogPopup,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

export interface PrimaryAccountDialogProps {
  /** The Everyday Accounts that can be chosen. */
  candidates: ReconciliationAccount[];
  /** The pinned Primary account; undefined lets Reconcile pick. */
  chosenAccountId?: string;
  onClose: () => void;
  /** Saves the Primary account; undefined lets Reconcile pick. */
  onPrimaryAccountChange: (accountId: string | undefined) => Promise<void>;
}

/** Choose the Primary account, or hand the pick back to Reconcile (#1212). */
export function PrimaryAccountDialog({
  candidates,
  chosenAccountId,
  onClose,
  onPrimaryAccountChange,
}: PrimaryAccountDialogProps) {
  // A choice that is gone or no longer Everyday reads as Reconcile's pick.
  const [selected, setSelected] = useState(
    candidates.some((a) => a.id === chosenAccountId)
      ? (chosenAccountId ?? "")
      : "",
  );
  const [saveFailed, setSaveFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  async function save(): Promise<void> {
    setSaveFailed(false);
    setIsSaving(true);
    try {
      await onPrimaryAccountChange(selected === "" ? undefined : selected);
      onClose();
    } catch {
      setSaveFailed(true);
    } finally {
      setIsSaving(false);
    }
  }

  const options = [
    { hint: COPY.letReconcilePickHint, id: "", name: COPY.letReconcilePick },
    ...candidates.map((a) => ({ hint: undefined, id: a.id, name: a.name })),
  ];

  return (
    <DialogRoot
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup>
          <DialogTitle>{COPY.title}</DialogTitle>
          <DialogDescription>{COPY.description}</DialogDescription>
          <form
            className="mt-4 flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <fieldset className="flex flex-col gap-1">
              <legend className="sr-only">{COPY.title}</legend>
              {options.map((option) => (
                <div
                  key={option.id}
                  className="flex flex-col rounded-md px-2 py-2 hover:bg-muted"
                >
                  <label className="flex cursor-pointer items-center gap-3 text-base font-medium pointer-fine:text-sm">
                    <input
                      type="radio"
                      name="primary-account"
                      value={option.id}
                      checked={selected === option.id}
                      aria-describedby={
                        option.hint === undefined
                          ? undefined
                          : `primary-option-hint-${option.id}`
                      }
                      onChange={() => {
                        setSelected(option.id);
                      }}
                    />
                    {option.name}
                  </label>
                  {option.hint !== undefined && (
                    <p
                      id={`primary-option-hint-${option.id}`}
                      className="pl-6 text-xs text-muted-foreground"
                    >
                      {option.hint}
                    </p>
                  )}
                </div>
              ))}
            </fieldset>
            {saveFailed && (
              <p role="alert" className="text-sm text-destructive">
                {COPY.saveFailed}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={onClose}>
                {COPY.cancelButton}
              </Button>
              <Button type="submit" disabled={isSaving}>
                {COPY.saveButton}
              </Button>
            </div>
          </form>
        </DialogPopup>
      </DialogPortal>
    </DialogRoot>
  );
}
