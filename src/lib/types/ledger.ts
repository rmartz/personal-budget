import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedger } from "@/lib/firebase/schema/budget-ledgers";
import type { LedgerActivity } from "@/lib/ledgers/activity";

export interface Ledger {
  id: string;
  name: string;
  cashCap?: number;
  priorSettings?: BudgetLedger["priorSettings"];
  cashBalance: number;
  investmentBalance: number;
  goalsCount?: number;
  lastActivity?: LedgerActivity;
}

export interface CreateLedgerInput {
  name: string;
  cashCap?: number;
  /** The cash the ledger starts with (#849), saved as its starting balance. */
  startingCash?: number;
  /** The money it starts with already invested, earmarked for it (#849). */
  startingInvested?: number;
  /** The user's today, the starting balance's date; needed with either. */
  startedOn?: CalendarDay;
}

export interface UpdateLedgerInput {
  name?: string;
  cashCap?: number | null;
}
