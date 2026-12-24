import { ACCOUNT_DELETION_DIALOG_COPY } from "@/components/profile/AccountDeletionDialog/AccountDeletionDialog.copy";
import { AlertDialogDescription } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ACCOUNT_DELETION_CONFIRMATION } from "@/lib/account-deletion";

export interface ConfirmStepProps {
  busy: boolean;
  typed: string;
  onTypedChange: (typed: string) => void;
}

/**
 * The dialog's first step: the hint to export first, and the field where the
 * user types the word that confirms the deletion.
 */
export function ConfirmStep({ busy, typed, onTypedChange }: ConfirmStepProps) {
  return (
    <div className="mt-4 flex flex-col gap-3">
      <AlertDialogDescription>
        {ACCOUNT_DELETION_DIALOG_COPY.exportHint}
      </AlertDialogDescription>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="delete-account-confirm">
          {ACCOUNT_DELETION_DIALOG_COPY.confirmLabel({
            word: ACCOUNT_DELETION_CONFIRMATION,
          })}
        </Label>
        <Input
          id="delete-account-confirm"
          autoComplete="off"
          value={typed}
          disabled={busy}
          onChange={(e) => {
            onTypedChange(e.target.value);
          }}
        />
      </div>
    </div>
  );
}
