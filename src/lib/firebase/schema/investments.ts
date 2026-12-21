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
  targetPercent: number;
}

export function investmentAccountToFirebase(
  account: Omit<InvestmentAccount, "id">,
): FirebaseInvestmentAccount {
  return {
    ...createdMonthField(account.createdMonth),
    name: account.name,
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
    targetPercent: parsed.targetPercent,
  };
}
