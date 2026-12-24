/** "1st", "2nd", "3rd", "4th" … "21st", "31st". */
function ordinal(day: number): string {
  const lastTwo = day % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${String(day)}th`;
  const suffix = { 1: "st", 2: "nd", 3: "rd" }[day % 10] ?? "th";
  return `${String(day)}${suffix}`;
}

/**
 * How a card's statement is paid, shown on Accounts and Reconcile (#1211).
 * Every message naming a due day is here, with its ordinal.
 */
export const CARD_PAYMENT_COPY = {
  /** A due day as the dialog offers it, such as "15th". */
  dueDayOption: ({ day }: { day: number }) => ordinal(day),
  /** A card's due day, when no Everyday Account pays it. */
  dueOnly: ({ dueDay }: { dueDay: number }) =>
    `Due by the ${ordinal(dueDay)} of each month`,
  /** The account a card names to pay its statement, then the day it is due. */
  payment: ({
    account,
    dueDay,
  }: {
    account: string;
    dueDay: number | undefined;
  }) =>
    dueDay === undefined
      ? `Paid from ${account}`
      : `Paid from ${account} by the ${ordinal(dueDay)} of each month`,
  /** Why the Primary account pays a card's statement on Reconcile. */
  pickedPayerHint:
    "This card names no Account to pay it, so your Primary account does.",
  /**
   * A card that names no account is paid from the Primary account (#1212):
   * named when it is known, then the day it is due.
   */
  primaryPayment: ({
    account,
    dueDay,
  }: {
    account: string | undefined;
    dueDay: number | undefined;
  }) => {
    if (account === undefined) {
      return dueDay === undefined
        ? "Paid from your Primary account"
        : `Paid from your Primary account by the ${ordinal(dueDay)} of each month`;
    }
    return dueDay === undefined
      ? `Paid from your Primary account (${account})`
      : `Paid from your Primary account (${account}) by the ${ordinal(dueDay)} of each month`;
  },
  /**
   * A card's statement still owed, listed under the Everyday account that
   * pays it on Reconcile.
   */
  statementPayment: ({
    amount,
    card,
    dueDay,
  }: {
    amount: string;
    card: string;
    dueDay: number | undefined;
  }) =>
    dueDay === undefined
      ? `Pays ${card} ${amount}`
      : `Pays ${card} ${amount} by the ${ordinal(dueDay)} of each month`,
} as const;
