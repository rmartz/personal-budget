export const SPEND_OUTCOME_NOTE_COPY = {
  belowZero: ({ amount }: { amount: string }) =>
    `This takes the Ledger's cash ${amount} below zero. Add a deposit to cover it.`,
  budgetOver: ({ amount, budget }: { amount: string; budget: string }) =>
    `${budget} will be ${amount} over. It comes out of next month's money, so plan to spend less then.`,
  budgetOverPeriod: ({
    amount,
    budget,
    day,
  }: {
    amount: string;
    budget: string;
    day: string;
  }) =>
    `${budget} will be ${amount} over. It comes out of its next amount on ${day}, so plan to spend less then.`,
  fromInvested: ({ amount }: { amount: string }) =>
    `${amount} of this comes from the Ledger's Investments. Reconcile may ask you to sell some.`,
} as const;
