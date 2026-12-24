export const DELETE_ACCOUNT_DIALOG_COPY = {
  cancelButton: "Cancel",
  confirmButton: "Delete my account",
  confirmLabel: ({ word }: { word: string }) => `Type ${word} to confirm`,
  deleted: "Your account was deleted.",
  deleting: "Deleting…",
  description:
    "This deletes every Ledger, Goal, Budget, Account, Expense, Deposit and Reconciliation you have, and your sign-in. It can't be undone.",
  exported: ({ filename }: { filename: string }) =>
    `Your data is downloading as ${filename}.`,
  exportError: "Your data could not be exported. Try again.",
  exportFirstButton: "Export first",
  exportHint: "To keep a copy of your data, export it first.",
  exporting: "Exporting…",
  failed:
    "Your account is locked but not fully deleted. Try again to finish deleting it.",
  passwordLabel: "Password",
  reauthDescription:
    "Your last sign-in was too long ago. Sign in again to delete your account.",
  reauthError: "Sign-in did not work. Try again.",
  reauthGoogleButton: "Sign in with Google and delete",
  reauthPasswordButton: "Sign in and delete",
  reauthWrongPassword: "That password is incorrect.",
  signInAgain:
    "Sign out and sign in again. Then come back here to delete your account.",
  signOutButton: "Sign out",
  title: "Delete your account?",
} as const;
