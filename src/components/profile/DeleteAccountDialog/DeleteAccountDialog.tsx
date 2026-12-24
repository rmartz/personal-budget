"use client";

import { useState } from "react";

import { getFirebaseErrorCode } from "@/components/auth/firebase-error-code";
import { NoteSlot } from "@/components/note-slot/NoteSlot";
import { ConfirmStep } from "@/components/profile/DeleteAccountDialog/ConfirmStep";
import { DELETE_ACCOUNT_DIALOG_COPY } from "@/components/profile/DeleteAccountDialog/DeleteAccountDialog.copy";
import { ReauthStep } from "@/components/profile/DeleteAccountDialog/ReauthStep";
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
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

export interface DeleteAccountDialogProps {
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
export function DeleteAccountDialog({
  open,
  reauthMethod,
  onOpenChange,
  onDelete,
  onExport,
  onReauthenticate,
  onSignInAgain,
}: DeleteAccountDialogProps) {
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
      // A retry sends the same request again: the account is locked, so
      // signing in again can't work.
      setStep("confirm");
      setNote({ kind: "error", message: DELETE_ACCOUNT_DIALOG_COPY.failed });
    }
  }

  async function reauthenticateAndDelete() {
    if (reauthMethod === "password" && password === "") {
      setNote({
        kind: "error",
        message: FORM_ERRORS_COPY.requiredField({
          field: DELETE_ACCOUNT_DIALOG_COPY.passwordLabel,
        }),
      });
      return;
    }
    try {
      await onReauthenticate(
        reauthMethod === "password" ? password : undefined,
      );
    } catch (error) {
      setNote({
        kind: "error",
        message: WRONG_PASSWORD_CODES.has(getFirebaseErrorCode(error))
          ? DELETE_ACCOUNT_DIALOG_COPY.reauthWrongPassword
          : DELETE_ACCOUNT_DIALOG_COPY.reauthError,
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
    } catch {
      setNote({
        kind: "error",
        message: DELETE_ACCOUNT_DIALOG_COPY.exportError,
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
            {DELETE_ACCOUNT_DIALOG_COPY.title}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {DELETE_ACCOUNT_DIALOG_COPY.description}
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
                {DELETE_ACCOUNT_DIALOG_COPY.exported({
                  filename: note.filename,
                })}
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
              {DELETE_ACCOUNT_DIALOG_COPY.cancelButton}
            </AlertDialogClose>
            {step === "confirm" && (
              <Button
                type="button"
                variant="outline"
                disabled={busy !== undefined}
                onClick={() => void handleExport()}
              >
                {busy === "exporting"
                  ? DELETE_ACCOUNT_DIALOG_COPY.exporting
                  : DELETE_ACCOUNT_DIALOG_COPY.exportFirstButton}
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
                  ? DELETE_ACCOUNT_DIALOG_COPY.deleting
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
  if (step === "confirm") return DELETE_ACCOUNT_DIALOG_COPY.confirmButton;
  return method === "google"
    ? DELETE_ACCOUNT_DIALOG_COPY.reauthGoogleButton
    : DELETE_ACCOUNT_DIALOG_COPY.reauthPasswordButton;
}
