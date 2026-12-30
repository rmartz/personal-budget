export const BILL_LIST_ITEM_COPY = {
  collectingLabel: ({ amount, month }: { amount: string; month: string }) =>
    `Collecting ${amount} for ${month}`,
  editAriaLabel: ({ name }: { name: string }) => `Edit ${name}`,
  // Read before the name, so a screen reader says "Bill: Phone".
  screenReaderPrefix: "Bill: ",
  setAsideLabel: "set aside",
} as const;
