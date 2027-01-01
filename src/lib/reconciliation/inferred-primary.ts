import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import {
  highestTarget,
  type TierSlotInputs,
  tierSlots,
} from "@/lib/reconciliation/account-slots";

export interface InferredPrimaryInputs extends TierSlotInputs {
  /** The one `countedBills` worked out, used while there is an Everyday account. */
  everydayPrimaryId: string | undefined;
}

/**
 * The account to use as Primary when none is chosen. In Everyday it goes by
 * every payment of the month, so what is paid never moves it (#1352). With no
 * Everyday account it is the one with the highest full target of any tier.
 * Holding a Bill due just outside the month never moves it (#1360), so the
 * expenses and targets given here leave those holds out.
 */
export function inferredPrimaryId({
  everydayPrimaryId,
  ...slotInputs
}: InferredPrimaryInputs): string | undefined {
  return slotInputs.accounts.some(
    ({ tier }) => tier === ReconciliationAccountTier.ShortTerm,
  )
    ? everydayPrimaryId
    : highestTarget(tierSlots(slotInputs).slots)?.accountId;
}
