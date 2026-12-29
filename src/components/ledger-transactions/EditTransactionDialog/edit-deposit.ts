import type { CalendarDay } from "@/lib/calendar-day";
import type { CheckedLedger } from "@/lib/ledgers/cash-below-zero";
import { depositChangeBelowZero } from "@/lib/ledgers/deposit-outcome";
import {
  belowZeroOutcome,
  type SpendOutcome,
} from "@/lib/ledgers/spend-outcome";

/** What the edit form checks a deposit's change against (#1264). */
export interface DepositChangeContext {
  /** The ledger as it stands, with the deposit in it. */
  ledger: CheckedLedger;
  /** The deposit being edited. */
  depositId: string;
}

interface EditDepositInput {
  /** Leave it out for anything but a deposit, or while the ledger loads. */
  depositChange?: DepositChangeContext;
  /** The amount as typed. */
  amount: string;
  date: CalendarDay;
  initialAmount: number;
  initialDate: CalendarDay;
}

/**
 * What an edited deposit does to the Ledger's cash (#1264), as an outcome
 * `SpendOutcomeNote` says the way it says a spend's: only cash it takes
 * below zero. Undefined when there is nothing to say, and for a deposit left
 * as it was, which the user has already seen the result of.
 */
export function editDepositOf({
  depositChange,
  amount,
  date,
  initialAmount,
  initialDate,
}: EditDepositInput): SpendOutcome | undefined {
  const parsed = parseFloat(amount);
  if (
    depositChange === undefined ||
    (parsed === initialAmount && date === initialDate)
  )
    return undefined;
  const belowZero = depositChangeBelowZero({
    change: { amount: parsed, date },
    depositId: depositChange.depositId,
    ledger: depositChange.ledger,
  });
  return belowZero > 0 ? belowZeroOutcome(belowZero) : undefined;
}
