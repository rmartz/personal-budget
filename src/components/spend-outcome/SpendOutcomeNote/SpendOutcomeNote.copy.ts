export const SPEND_OUTCOME_NOTE_COPY = {
  belowZero: ({ amount }: { amount: string }) =>
    `This will take the Ledger's cash ${amount} below zero. Deposit more to the Ledger to bring it back above $0.`,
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
    `${budget} will be ${amount} over. It comes out of its money from ${day}, so plan to spend less then.`,
  fromInvested: ({ amount }: { amount: string }) =>
    `${amount} of this comes from the Ledger's Investments. Reconcile may ask you to sell some.`,
} as const;
