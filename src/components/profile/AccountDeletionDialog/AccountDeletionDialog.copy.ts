export const ACCOUNT_DELETION_DIALOG_COPY = {
  cancelButton: "Cancel",
  confirmButton: "Delete everything",
  confirmLabel: ({ word }: { word: string }) => `Type ${word} to confirm`,
  deleted: "Your sign-in and data were deleted.",
  deleting: "Deleting…",
  description:
    "This deletes your sign-in and all your data. It can't be undone.",
  exported: ({ filename }: { filename: string }) =>
    `Your data is downloading as ${filename}.`,
  exportError: "Your data could not be exported. Try again.",
  exportFirstButton: "Export first",
  exportHint: "Export your data first to keep a copy.",
  exporting: "Exporting…",
  exportTooLarge:
    "Your data is over the 4 MB export limit, so it can't be exported here.",
  failed:
    "Your data could not be fully deleted. Try again. If it keeps failing, the rest will be deleted for you.",
  passwordLabel: "Password",
  reauthDescription: "Sign in again to delete your data.",
  reauthError: "Sign-in did not work. Try again.",
  reauthGoogleButton: "Sign in with Google and delete",
  reauthPasswordButton: "Sign in and delete",
  reauthWrongPassword: "That password is incorrect.",
  signInAgain:
    "Sign out and sign in again. Then come back here to delete your data.",
  signOutButton: "Sign out",
  title: "Delete All Your Data?",
} as const;
