import { z } from "zod";

import {
  createdMonthField,
  createdMonthSchema,
} from "@/lib/firebase/schema/created-month";

export enum Posture {
  Aggressive = "aggressive",
  Balanced = "balanced",
  Conservative = "conservative",
}

// The Firebase shape omits `id`; it is carried by the Firebase key
// (`users/{uid}/investmentAccounts/{accountId}`), mirroring reconciliationAccounts.
const FirebaseInvestmentAccountSchema = z.object({
  createdMonth: createdMonthSchema,
  name: z.string(),
  // Absent on holdings saved before #1186: the trade's inferred account.
  settlementAccountId: z.string().optional(),
  targetPercent: z.number(),
});

export type FirebaseInvestmentAccount = z.infer<
  typeof FirebaseInvestmentAccountSchema
>;

export interface InvestmentAccount {
  /** The user's local month when it was added (`createdMonthSchema`). */
  createdMonth?: string;
  id: string;
  name: string;
  /**
   * The cash account this holding's trades settle through. Absent, or naming
   * an account that is gone, they settle through the month's inferred trade
   * account (`tradeAccountId`).
   */
  settlementAccountId?: string;
  targetPercent: number;
}

export function investmentAccountToFirebase(
  account: Omit<InvestmentAccount, "id">,
): FirebaseInvestmentAccount {
  return {
    ...createdMonthField(account.createdMonth),
    name: account.name,
    ...(account.settlementAccountId !== undefined
      ? { settlementAccountId: account.settlementAccountId }
      : {}),
    targetPercent: account.targetPercent,
  };
}

export function firebaseToInvestmentAccount(
  id: string,
  data: unknown,
): InvestmentAccount {
  const parsed = FirebaseInvestmentAccountSchema.parse(data);
  return {
    ...createdMonthField(parsed.createdMonth),
    id,
    name: parsed.name,
    ...(parsed.settlementAccountId !== undefined
      ? { settlementAccountId: parsed.settlementAccountId }
      : {}),
    targetPercent: parsed.targetPercent,
  };
}
