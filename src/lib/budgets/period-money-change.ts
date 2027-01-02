/**
 * Starts a Budget's periods over with another way to repeat (`period-money.ts`,
 * #1376). Another amount needs nothing here: it limits what each period takes of
 * the money that comes in (`budget-period-changes.ts`), and a lower one brings
 * later periods down to it as the next begins (`spreadLowered`).
 */
import {
  emptyPeriods,
  type Holding,
  laterCents,
  ownBalanceCents,
  type PeriodMoney,
} from "@/lib/budgets/period-money";
import { fillLater } from "@/lib/budgets/period-money-fill";
import type { CalendarDay } from "@/lib/dates";

/**
 * Starts the periods over with another way to repeat. The new ones take what
 * the old ones held, the current one first: its whole amount, or what was left
 * if that is more, so what is left never goes down. What earlier periods spent
 * ahead stays.
 */
export function restartPeriods(
  money: PeriodMoney,
  { amount, cadence }: Pick<PeriodMoney, "amount" | "cadence">,
  date: CalendarDay,
  { held, spent }: Holding,
): PeriodMoney {
  const later = laterCents(money);
  // What earlier periods spent ahead came out of the current one's own money.
  const own = Math.min(ownBalanceCents(money, spent), held - later);
  const kept = Math.max(0, own);
  const pool = later + kept;
  const restarted = emptyPeriods(cadence, amount, date, spent);
  restarted.cap = money.cap;
  const filled = Math.max(kept, Math.min(amount, pool));
  restarted.current.filled = filled;
  if (filled > amount) restarted.current.hasMoreThanAmount = true;
  fillLater(restarted, date, pool - filled);
  return restarted;
}
