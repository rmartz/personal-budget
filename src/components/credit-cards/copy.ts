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
  /** A card's due day, when no Everyday account pays it. */
  dueOnly: ({ dueDay }: { dueDay: number }) =>
    `Due by the ${ordinal(dueDay)} of each month`,
  /**
   * The account that pays the statement, or any Everyday account when none
   * is chosen, then the day it is due when one is set.
   */
  payment: ({
    account,
    dueDay,
  }: {
    account: string | undefined;
    dueDay: number | undefined;
  }) => {
    if (account === undefined) {
      return dueDay === undefined
        ? "Paid from any Everyday account"
        : `Paid from any Everyday account by the ${ordinal(dueDay)} of each month`;
    }
    return dueDay === undefined
      ? `Paid from ${account}`
      : `Paid from ${account} by the ${ordinal(dueDay)} of each month`;
  },
  /** Why a card's payer on Reconcile is one it didn't name. */
  pickedPayerHint: "Picked by Reconcile: this card names no Everyday account.",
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
