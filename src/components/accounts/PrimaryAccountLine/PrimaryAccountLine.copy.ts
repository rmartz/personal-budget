export const PRIMARY_ACCOUNT_LINE_COPY = {
  changeAriaLabel: "Change your Primary account",
  changeButton: "Change",
  dynamic: "Dynamic",
  dynamicHint:
    "Reconcile picked it from this month's targets. It can change when a balance does.",
  notYetPicked:
    "Reconcile picks your Primary account once this month's balances are in.",
  pinAriaLabel: ({ name }: { name: string }) =>
    `Keep ${name} as your Primary account`,
  pinButton: "Pin",
  primary: "Primary",
  primaryHint:
    "Every transfer goes to or from your Primary account, and it pays Everyday Expenses with no Account chosen.",
  saveFailed: "Your Primary account couldn't be saved. Try again.",
  unpinAriaLabel: "Let Reconcile pick your Primary account",
  unpinButton: "Unpin",
} as const;
