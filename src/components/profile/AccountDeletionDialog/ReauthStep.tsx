import { ACCOUNT_DELETION_DIALOG_COPY } from "@/components/profile/AccountDeletionDialog/AccountDeletionDialog.copy";
import { AlertDialogDescription } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ReauthMethod } from "@/lib/account-deletion";

export interface ReauthStepProps {
  busy: boolean;
  method: ReauthMethod;
  password: string;
  onPasswordChange: (password: string) => void;
  onSignInAgain: () => void;
}

/**
 * The dialog's sign-in-again step, shown when the last sign-in is too old to
 * delete the account. Its submit button is the dialog's own.
 */
export function ReauthStep({
  busy,
  method,
  password,
  onPasswordChange,
  onSignInAgain,
}: ReauthStepProps) {
  return (
    <div className="mt-4 flex flex-col gap-3">
      <AlertDialogDescription>
        {method === "sign-in-again"
          ? ACCOUNT_DELETION_DIALOG_COPY.signInAgain
          : ACCOUNT_DELETION_DIALOG_COPY.reauthDescription}
      </AlertDialogDescription>
      {method === "password" && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="delete-account-password">
            {ACCOUNT_DELETION_DIALOG_COPY.passwordLabel}
          </Label>
          <Input
            id="delete-account-password"
            type="password"
            autoComplete="current-password"
            value={password}
            disabled={busy}
            onChange={(e) => {
              onPasswordChange(e.target.value);
            }}
          />
        </div>
      )}
      {method === "sign-in-again" && (
        <div>
          <Button type="button" variant="outline" onClick={onSignInAgain}>
            {ACCOUNT_DELETION_DIALOG_COPY.signOutButton}
          </Button>
        </div>
      )}
    </div>
  );
}
