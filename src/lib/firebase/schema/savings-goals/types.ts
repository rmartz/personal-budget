import type { CalendarDay } from "@/lib/calendar-day";
import type { Cadence } from "@/lib/schedule";

/**
 * What makes a Budget a Bill (#1291): a Budget record that writes its own
 * Ledger Expense on each due day of its cadence (`writeDueBills`).
 */
export interface SavingsGoalBill {
  /** The amount is the same every time, so a payment is never estimated. */
  isFixed?: true;
  /** The first due day whose payment hasn't been written yet. */
  nextDueOn: CalendarDay;
  /** The Everyday account that pays it; never set with `cardId`. */
  payingAccountId?: string;
  /** The credit card it is charged to; never set with `payingAccountId`. */
  cardId?: string;
}

/** What a skipped payment was beyond its amount and day, to restore it from. */
export interface SkippedPayment {
  description: string;
  /** Its amount was the Bill's estimate. */
  estimated?: true;
  /** The user had changed it, so restored it wouldn't follow the Bill. */
  isEdited?: true;
  notes?: string;
}

/**
 * One payment of a Bill as the user left it on some day (#1404): at its own
 * amount and day, `skipped` when it won't be made, or back to what the Bill
 * says for it.
 */
export type BillPaymentChange =
  | { followsBill: true }
  | { amount: number; date: CalendarDay; skipped?: SkippedPayment };

/** One payment's changes, by the day each was made. */
export type BillPaymentHistory = Record<CalendarDay, BillPaymentChange>;

/** Money spent on a goal: one piece of paying for it. */
export interface SavingsGoalPurchase {
  id: string;
  amount: number;
  /** The calendar day of the purchase, as `YYYY-MM-DD`. */
  date: string;
  /** The ledger expense that recorded the purchase, when there is one. */
  transactionId?: string;
}

/** A stretch of days a goal was closed before it was reopened. */
export interface SavingsGoalClosedPeriod {
  /** The calendar day it closed. */
  closedAt: CalendarDay;
  /** The calendar day it reopened: it is open again from this day. */
  reopenedAt: CalendarDay;
}

/** The settings that steer a goal's funding. */
export interface SavingsGoalSettings {
  priority: number;
  /** The target, or on a budget its cap; absent on a budget with no cap (#1082). */
  targetAmount?: number;
  /** A budget's monthly amount; absent on goals and older budgets. */
  monthlyAmount?: number;
  /** A budget's cadence (#1291); absent means monthly, by `monthlyAmount`. */
  cadence?: Cadence;
  /** With a cadence: what one period may spend, or one payment is. */
  periodAmount?: number;
}

/**
 * A savings goal as stored. Its funding is not stored: it is derived by
 * replaying its ledger (see `FundedSavingsGoal`).
 */
export interface BudgetLedgerSavingsGoal {
  id: string;
  ledgerId: string;
  name: string;
  /**
   * A goal's target; on a budget, its cap. Every goal has one. A budget may
   * have none (#1082): it then collects its monthly amount every month with
   * no limit on what it holds. `isGoalNotBudget` narrows it to a number.
   */
  targetAmount?: number;
  priority: number;
  /**
   * The calendar day the goal was created (or moved to this ledger). It takes
   * funding only from that day on. Absent on goals saved before it existed,
   * which count as open from the ledger's start.
   */
  createdAt?: CalendarDay;
  /**
   * When on its `createdAt` day the goal was created (or moved in), as an ISO
   * timestamp (#1039): that day it takes a share only of money recorded
   * after it (a transaction's `createdAt`). Absent on goals saved before it
   * existed, which share the whole of their first day.
   */
  createdAtTime?: string;
  /**
   * The settings in force before each change, keyed by the calendar day the
   * change took effect: a change applies only from its day on (see
   * `goalSettingsOn`). Absent until the goal's settings first change.
   */
  priorSettings?: Record<CalendarDay, SavingsGoalSettings>;
  /** Earlier closings that were reopened, oldest first. */
  closedPeriods: SavingsGoalClosedPeriod[];
  /** Purchases made towards the goal, oldest first. */
  purchases: SavingsGoalPurchase[];
  /**
   * The purchase that closed the goal, recorded with "Record and close
   * goal". Reopening keeps it and clears this; deleting its expense undoes the
   * closing. Absent on an open goal and on one closed by hand.
   */
  closedByPurchase?: string;
  /**
   * Present on a budget (#759): a record that collects up to
   * `monthlyAmount` from each month's deposits, ahead of the goals. Its cap
   * is its target plus everything spent from it, so what it holds never
   * passes the target (`goalCapCents`).
   */
  refills?: true;
  /**
   * On a budget: the most it collects from deposits in one calendar month,
   * for spending from the next (#759). Absent on a budget saved before
   * allowances, which collects up to its cap with no monthly limit.
   */
  monthlyAmount?: number;
  /**
   * On a budget, how often its period starts, or on a Bill how often its
   * payment falls due (#1291). Absent on a monthly budget, which collects
   * `monthlyAmount`. With a cadence the budget collects a smoothed monthly
   * allowance (`src/lib/schedule`) and has no `monthlyAmount`.
   */
  cadence?: Cadence;
  /**
   * With a cadence: what one period may spend (a budget), or what one
   * payment is expected to be (a Bill).
   */
  periodAmount?: number;
  /** Present only on a Bill (#1291), which is a budget with a cadence. */
  bill?: SavingsGoalBill;
  /**
   * On a Bill: the changes the user made to its payments still to come
   * (#1404), by due day. Each counts only from the day it was made
   * (`paymentChangeOn`), so money already deposited stays where it went. A
   * due day that isn't here follows the Bill.
   */
  paymentChanges?: Record<CalendarDay, BillPaymentHistory>;
  /**
   * What it takes when it is created, at most (#1068): a new budget starts
   * funded for its first month from the ledger's free money, never below zero
   * (`ledgerOpenings`), and that counts as its first month's collection. Not
   * a deposit, so it never counts towards a goal's deposit rate. Absent on
   * records saved without one, which start at zero.
   */
  openingAmount?: number;
  /**
   * The calendar day the goal closed, as `YYYY-MM-DD`; absent while it is
   * open. A closed goal keeps its purchases but takes no part in funding, and
   * its `priority` is no longer meaningful.
   */
  closedAt?: string;
  /**
   * The calendar day the goal was deleted. A deleted goal is kept, closed and
   * hidden from every read the app shows, so the funding it held before that
   * day stays as it was (see `isGoalDeleted`).
   */
  deletedAt?: CalendarDay;
  /**
   * On the record a goal leaves behind when it moves to another ledger: the
   * goal's own id, which this ledger's transactions from before the move
   * still name. Between its `createdAt` and `deletedAt`, those transactions
   * belong to this record (`ledgerEventDays`).
   */
  movedGoalId?: string;
  /**
   * On a goal moved to this ledger: the `transferId` of the transfer in that
   * brought its funding. The record it leaves behind if it moves on keeps
   * it, so each transfer in naming the goal belongs to the record that
   * arrived with it, even when the goal comes back the same day
   * (`ledgerEventDays`).
   */
  arrivalTransferId?: string;
}

/** What a budget collected for one calendar month (#759, #1156). */
export interface BudgetCollection {
  /** The month the money is for, as `YYYY-MM`: spendable from its 1st. */
  month: string;
  /** What it collected for that month. */
  amount: number;
}

/**
 * What a budget with a cadence has left in its current period (#1307), in
 * dollars (`periodFigures`).
 */
export interface BudgetPeriodFigures {
  /**
   * What it can spend through `end`: the period's amount and what earlier
   * periods left, less what they overspent and what the period has spent,
   * never more than it holds. Below zero once it has spent ahead.
   */
  availableAmount: number;
  /** The part of `availableAmount` that earlier periods left. */
  carriedOverAmount: number;
  end: CalendarDay;
  /** What it collects ahead for next month in all. */
  nextMonthTarget: number;
  start: CalendarDay;
}

/**
 * A goal with its funding, derived by replaying its ledger
 * (`computeLedgerGoalFunding`).
 */
export interface FundedSavingsGoal extends BudgetLedgerSavingsGoal {
  /**
   * Everything set aside for the goal so far, including what has since been
   * spent on it. It can be less than its ledger purchases: what a purchase
   * spent beyond the goal's funding is owed, and later deposits repay it. See `computeGoalProgress` for the
   * derived figures.
   */
  fundedAmount: number;
  /**
   * What the replay found the goal still owes for ledger purchases its
   * funding didn't cover, 0 when it owes nothing. The replay is its only
   * source: a stored purchase follows its expense in a separate write, so the
   * two can briefly disagree.
   */
  owedAmount: number;
  /**
   * On a budget: what it collected for each month it collected anything
   * for, oldest first, spendable from that month's 1st (#1156).
   */
  collected?: BudgetCollection[];
  /**
   * On a Bill: what it still has of what it held when this month began, any
   * opening taken since included (`monthStartTracker`). Below zero when it
   * owed.
   */
  heldAtMonthStart?: number;
  /** On a budget with a cadence, never a Bill: its current period (#1307). */
  period?: BudgetPeriodFigures;
}

/** A budget (#759): a record that refills (`isBudget`). */
export type BudgetOnly<T extends Pick<BudgetLedgerSavingsGoal, "refills">> =
  T & { refills: true };

/** A goal proper, never a budget (`isGoalNotBudget`). */
export type GoalOnly<T extends Pick<BudgetLedgerSavingsGoal, "refills">> = T & {
  refills?: never;
  /** Every goal has a target; only a budget can go without a cap (#1082). */
  targetAmount: number;
};

/** A goal with its funding, never a budget: what goal lists show. */
export type FundedGoal = GoalOnly<FundedSavingsGoal>;

/** A budget with its funding. */
export type FundedBudget = BudgetOnly<FundedSavingsGoal>;
