export const ACCOUNT_DELETION_DIALOG_COPY = {
  cancelButton: "Cancel",
  confirmButton: "Delete my account",
  confirmLabel: ({ word }: { word: string }) => `Type ${word} to confirm`,
  deleted: "Your account was deleted.",
  deleting: "Deleting…",
  description:
    "This deletes your sign-in and all your data: every Ledger, Goal, Budget, Account, Bill, Expense, Deposit and Reconciliation. It can't be undone.",
  exportFirstButton: "Export first",
  exportHint: "Export your data first to keep a copy.",
  exporting: "Exporting…",
  failed: "The deletion did not finish. Try again.",
  passwordLabel: "Password",
  reauthDescription: "Sign in again to delete your account.",
  reauthError: "Sign-in did not work. Try again.",
  reauthGoogleButton: "Sign in with Google and delete",
  reauthPasswordButton: "Sign in and delete",
  reauthWrongPassword: "That password is incorrect.",
  signInAgain:
    "Sign out and sign in again. Then come back here to delete your account.",
  signOutButton: "Sign out",
  title: "Delete Your Account?",
  unfinished:
    "Your sign-in is disabled but the deletion did not finish. The rest will be deleted for you.",
} as const;
