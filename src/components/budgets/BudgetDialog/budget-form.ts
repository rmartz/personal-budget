/**
 * The Budget dialog's form, as typed, and how it is checked and turned into
 * what the dialog saves. Pure, so the rules are tested apart from the form.
 */
import { BUDGET_DIALOG_COPY as COPY } from "@/components/budgets/BudgetDialog/BudgetDialog.copy";
import { amountFromText, textFromAmount } from "@/components/currency-input";
import { isDayOfMonth } from "@/lib/bills/bill-repeat";
import {
  areDaysApart,
  type BudgetAmount,
  type BudgetRepeat,
  budgetRepeatOf,
  twiceMonthlyCadence,
  weeksCadence,
} from "@/lib/budgets/budget-repeat";
import {
  type CalendarDay,
  calendarDayFromNumber,
  calendarDayNumber,
  calendarDayOfMonth,
  calendarDayWeekday,
  formatCalendarDayNear,
  isCalendarDay,
} from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";
import type { Cadence } from "@/lib/schedule";
import type { BudgetInput } from "@/services/budgets";

/**
 * A budget being edited. A stored one may lack an amount (one saved before
 * allowances); the form requires one before it saves.
 */
export type EditedBudget = Pick<
  BudgetLedgerSavingsGoal,
  | "cadence"
  | "createdAt"
  | "monthlyAmount"
  | "name"
  | "periodAmount"
  | "priorSettings"
  | "targetAmount"
>;

/** What the dialog's fields hold. */
export interface BudgetForm {
  name: string;
  repeat: BudgetRepeat;
  /** For each period: a month, or what `repeat` says. */
  amount: string;
  /** Blank for no cap (#1082). */
  cap: string;
  /** Weekly: the day weeks start on, 0 for Sunday. */
  weekday: number;
  /** Every 2 weeks: the day the period today is in started. */
  startOn: string;
  /** Twice a month: the two days its periods start. */
  firstDay: string;
  secondDay: string;
}

export type BudgetFormErrors = Partial<
  Record<
    "amount" | "cap" | "firstDay" | "name" | "secondDay" | "startOn",
    string
  >
>;

const MONDAY = 1;

/** The latest `weekday` on or before `today`. */
function latestWeekday(weekday: number, today: CalendarDay): CalendarDay {
  const back = (calendarDayWeekday(today) - weekday + 7) % 7;
  return calendarDayFromNumber(calendarDayNumber(today) - back);
}

/** The days the 2 weeks `today` is in can have started: it or the 13 before. */
export function twoWeekStarts(today: CalendarDay): {
  first: CalendarDay;
  last: CalendarDay;
} {
  return {
    first: calendarDayFromNumber(calendarDayNumber(today) - 13),
    last: today,
  };
}

/** Whether `startOn` is a day the 2 weeks `today` is in can have started. */
function isTwoWeekStart(startOn: string, today: CalendarDay): boolean {
  const { first, last } = twoWeekStarts(today);
  return isCalendarDay(startOn) && startOn >= first && startOn <= last;
}

/**
 * The amount the form shows for `repeat`: the budget's own when that is how
 * it repeats, else blank. An amount for a month would be far too much for a
 * week, so one is never carried over to another choice.
 */
export function amountForRepeat(
  budget: EditedBudget | undefined,
  repeat: BudgetRepeat,
): string {
  return budgetRepeatOf(budget?.cadence) === repeat
    ? textFromAmount(budget?.periodAmount ?? budget?.monthlyAmount)
    : "";
}

/** The form for a new budget, or for editing `budget` on `today`. */
export function budgetFormOf(
  budget: EditedBudget | undefined,
  today: CalendarDay,
): BudgetForm {
  const cadence = budget?.cadence;
  const repeat = budgetRepeatOf(cadence);
  const weekday =
    cadence?.unit === "week" ? calendarDayWeekday(cadence.anchorOn) : MONDAY;
  const days =
    cadence?.unit === "twiceMonthly"
      ? [calendarDayOfMonth(cadence.anchorOn), cadence.secondDay]
      : [1, 15];
  return {
    // A cadence no Budget offers shows as monthly, its amount asked for again.
    amount: amountForRepeat(budget, repeat ?? "month"),
    cap: textFromAmount(budget?.targetAmount),
    firstDay: String(Math.min(...days)),
    name: budget?.name ?? "",
    repeat: repeat ?? "month",
    secondDay: String(Math.max(...days)),
    startOn:
      cadence !== undefined && repeat === "twoWeeks"
        ? weeksCadence(2, cadence.anchorOn, today).anchorOn
        : latestWeekday(weekday, today),
    weekday,
  };
}

/** A day of the month as typed, or undefined if it isn't one. */
function dayOfMonthFrom(text: string): number | undefined {
  const day = Number(text);
  return text.trim() !== "" && isDayOfMonth(day) ? day : undefined;
}

/**
 * The form's cadence, undefined when it is monthly or its start isn't valid
 * yet.
 */
export function formCadence(
  form: BudgetForm,
  today: CalendarDay,
): Cadence | undefined {
  switch (form.repeat) {
    case "month":
      return undefined;
    case "twiceMonthly": {
      const first = dayOfMonthFrom(form.firstDay);
      const second = dayOfMonthFrom(form.secondDay);
      return first === undefined ||
        second === undefined ||
        !areDaysApart(first, second)
        ? undefined
        : twiceMonthlyCadence(first, second, today);
    }
    case "twoWeeks":
      return isTwoWeekStart(form.startOn, today)
        ? weeksCadence(2, form.startOn, today)
        : undefined;
    case "week":
      return weeksCadence(1, latestWeekday(form.weekday, today), today);
  }
}

/** The form's amount and how often, once both are valid. */
export function formAmount(
  form: BudgetForm,
  today: CalendarDay,
): BudgetAmount | undefined {
  const amount = amountFromText(form.amount);
  if (amount === undefined || !(amount > 0)) return undefined;
  if (form.repeat === "month") return { monthlyAmount: amount };
  const cadence = formCadence(form, today);
  return cadence === undefined ? undefined : { cadence, periodAmount: amount };
}

/** Whether the form's cap is one it can save: none, or $0 or more. */
export function isCapValid({ cap }: BudgetForm): boolean {
  if (cap.trim() === "") return true;
  const amount = amountFromText(cap);
  return amount !== undefined && amount >= 0;
}

/** What the start of a period under Advanced has wrong. */
function startErrors(form: BudgetForm, today: CalendarDay): BudgetFormErrors {
  if (form.repeat === "twoWeeks") {
    const { first, last } = twoWeekStarts(today);
    return isTwoWeekStart(form.startOn, today)
      ? {}
      : {
          startOn: COPY.startDateInvalid({
            first: formatCalendarDayNear(first, today),
            last: formatCalendarDayNear(last, today),
          }),
        };
  }
  if (form.repeat !== "twiceMonthly") return {};
  const first = dayOfMonthFrom(form.firstDay);
  const second = dayOfMonthFrom(form.secondDay);
  return {
    ...(first === undefined ? { firstDay: COPY.dayOfMonthInvalid } : {}),
    ...(second === undefined || second === first
      ? { secondDay: COPY.secondDayInvalid }
      : first !== undefined && !areDaysApart(first, second)
        ? { secondDay: COPY.daysFallTogether }
        : {}),
  };
}

/** The form's errors, by field; none when it can be saved. */
export function budgetFormErrors(
  form: BudgetForm,
  today: CalendarDay,
): BudgetFormErrors {
  const amount = amountFromText(form.amount);
  return {
    ...(form.name.trim() === ""
      ? { name: FORM_ERRORS_COPY.requiredField({ field: COPY.nameLabel }) }
      : {}),
    ...(form.amount.trim() === ""
      ? {
          amount: FORM_ERRORS_COPY.requiredField({
            field: COPY.amountLabels[form.repeat],
          }),
        }
      : amount === undefined || !(amount > 0)
        ? { amount: COPY.amountInvalid }
        : {}),
    ...(isCapValid(form) ? {} : { cap: COPY.capInvalid }),
    ...startErrors(form, today),
  };
}

/** What the form saves, or undefined while it has errors. */
export function budgetInputOf(
  form: BudgetForm,
  today: CalendarDay,
): BudgetInput | undefined {
  const amount = formAmount(form, today);
  if (
    amount === undefined ||
    Object.keys(budgetFormErrors(form, today)).length > 0
  )
    return undefined;
  const cap = amountFromText(form.cap);
  return {
    ...amount,
    name: form.name.trim(),
    ...(cap !== undefined ? { targetAmount: cap } : {}),
  };
}
