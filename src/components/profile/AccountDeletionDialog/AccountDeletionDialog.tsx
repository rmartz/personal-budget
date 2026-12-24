"use client";

import { useState } from "react";

import { getFirebaseErrorCode } from "@/components/auth/firebase-error-code";
import { NoteSlot } from "@/components/note-slot/NoteSlot";
import { ACCOUNT_DELETION_DIALOG_COPY } from "@/components/profile/AccountDeletionDialog/AccountDeletionDialog.copy";
import { ConfirmStep } from "@/components/profile/AccountDeletionDialog/ConfirmStep";
import { ReauthStep } from "@/components/profile/AccountDeletionDialog/ReauthStep";
import { DATA_BACKUP_COPY } from "@/components/profile/DataBackupCard/DataBackupCard.copy";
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
import {
  ACCOUNT_DELETION_CONFIRMATION,
  type AccountDeletionResult,
  type ReauthMethod,
} from "@/lib/account-deletion";
import { DataExportTooLargeError } from "@/lib/data-export/format";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

export interface AccountDeletionDialogProps {
  open: boolean;
  reauthMethod: ReauthMethod;
  onOpenChange: (open: boolean) => void;
  /** Deletes the account; on "deleted" the caller signs out and leaves. */
  onDelete: () => Promise<AccountDeletionResult>;
  /** Downloads the user's data and resolves to the file's name. */
  onExport: () => Promise<string>;
  /** Signs in again: with `password`, or with Google's popup without one. */
  onReauthenticate: (password: string | undefined) => Promise<void>;
  onSignInAgain: () => void;
}

type Note =
  | { kind: "none" }
  | { kind: "error"; message: string }
  | { kind: "exported"; filename: string };

const WRONG_PASSWORD_CODES = new Set([
  "auth/invalid-credential",
  "auth/wrong-password",
]);

/**
 * Asks the user to confirm deleting their account by typing a word, offers
 * the data export first, and asks for a fresh sign-in when the last one is
 * too old. While a step runs the dialog can't be closed.
 */
export function AccountDeletionDialog({
  open,
  reauthMethod,
  onOpenChange,
  onDelete,
  onExport,
  onReauthenticate,
  onSignInAgain,
}: AccountDeletionDialogProps) {
  const [typed, setTyped] = useState("");
  const [password, setPassword] = useState("");
  const [step, setStep] = useState<"confirm" | "reauth">("confirm");
  const [busy, setBusy] = useState<"deleting" | "exporting" | undefined>();
  const [note, setNote] = useState<Note>({ kind: "none" });
  const confirmed =
    typed.trim().toLowerCase() === ACCOUNT_DELETION_CONFIRMATION;
  const canSubmit = busy === undefined && (step === "reauth" || confirmed);

  async function runDeletion() {
    const result = await onDelete();
    if (result === "sign-in-required") {
      setStep("reauth");
    } else if (result === "failed") {
      showFailed();
    }
  }

  function showFailed() {
    // A retry sends the request again. The account may be disabled by now,
    // so signing in again can't work.
    setStep("confirm");
    setNote({ kind: "error", message: ACCOUNT_DELETION_DIALOG_COPY.failed });
  }

  async function reauthenticateAndDelete() {
    if (reauthMethod === "password" && password === "") {
      setNote({
        kind: "error",
        message: FORM_ERRORS_COPY.requiredField({
          field: ACCOUNT_DELETION_DIALOG_COPY.passwordLabel,
        }),
      });
      return;
    }
    try {
      await onReauthenticate(
        reauthMethod === "password" ? password : undefined,
      );
    } catch (error) {
      if (getFirebaseErrorCode(error) === "auth/user-disabled") {
        // An earlier try disabled the account before it failed.
        showFailed();
        return;
      }
      setNote({
        kind: "error",
        message: WRONG_PASSWORD_CODES.has(getFirebaseErrorCode(error))
          ? ACCOUNT_DELETION_DIALOG_COPY.reauthWrongPassword
          : ACCOUNT_DELETION_DIALOG_COPY.reauthError,
      });
      return;
    }
    setPassword("");
    await runDeletion();
  }

  async function handleSubmit() {
    setBusy("deleting");
    setNote({ kind: "none" });
    try {
      await (step === "confirm" ? runDeletion() : reauthenticateAndDelete());
    } finally {
      setBusy(undefined);
    }
  }

  async function handleExport() {
    setBusy("exporting");
    try {
      setNote({ kind: "exported", filename: await onExport() });
    } catch (error) {
      setNote({
        kind: "error",
        message:
          error instanceof DataExportTooLargeError
            ? DATA_BACKUP_COPY.exportTooLarge
            : DATA_BACKUP_COPY.exportError,
      });
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <AlertDialogRoot
      open={open}
      onOpenChange={(next) => {
        if (next || busy === undefined) {
          setTyped("");
          setPassword("");
          setStep("confirm");
          setNote({ kind: "none" });
          onOpenChange(next);
        }
      }}
    >
      <AlertDialogPortal>
        <AlertDialogBackdrop />
        <AlertDialogPopup>
          <AlertDialogTitle>
            {ACCOUNT_DELETION_DIALOG_COPY.title}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {ACCOUNT_DELETION_DIALOG_COPY.description}
          </AlertDialogDescription>
          {step === "confirm" ? (
            <ConfirmStep
              busy={busy !== undefined}
              typed={typed}
              onTypedChange={setTyped}
            />
          ) : (
            <ReauthStep
              busy={busy !== undefined}
              method={reauthMethod}
              password={password}
              onPasswordChange={setPassword}
              onSignInAgain={onSignInAgain}
            />
          )}
          <NoteSlot>
            {note.kind === "exported" && (
              <p role="status" className="mt-3 text-sm text-muted-foreground">
                {DATA_BACKUP_COPY.exported(note.filename)}
              </p>
            )}
            {note.kind === "error" && (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {note.message}
              </p>
            )}
          </NoteSlot>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <AlertDialogClose disabled={busy !== undefined}>
              {ACCOUNT_DELETION_DIALOG_COPY.cancelButton}
            </AlertDialogClose>
            {step === "confirm" && (
              <Button
                type="button"
                variant="outline"
                disabled={busy !== undefined}
                onClick={() => void handleExport()}
              >
                {busy === "exporting"
                  ? ACCOUNT_DELETION_DIALOG_COPY.exporting
                  : ACCOUNT_DELETION_DIALOG_COPY.exportFirstButton}
              </Button>
            )}
            {(step === "confirm" || reauthMethod !== "sign-in-again") && (
              <Button
                type="button"
                variant="destructive"
                disabled={!canSubmit}
                onClick={() => void handleSubmit()}
              >
                {busy === "deleting"
                  ? ACCOUNT_DELETION_DIALOG_COPY.deleting
                  : submitLabel(step, reauthMethod)}
              </Button>
            )}
          </div>
        </AlertDialogPopup>
      </AlertDialogPortal>
    </AlertDialogRoot>
  );
}

function submitLabel(step: "confirm" | "reauth", method: ReauthMethod): string {
  if (step === "confirm") return ACCOUNT_DELETION_DIALOG_COPY.confirmButton;
  return method === "google"
    ? ACCOUNT_DELETION_DIALOG_COPY.reauthGoogleButton
    : ACCOUNT_DELETION_DIALOG_COPY.reauthPasswordButton;
}
