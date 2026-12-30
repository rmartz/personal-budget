/**
 * The Bill dialog's form, as typed, and how it is checked and turned into
 * what the dialog saves. Pure, so the rules are tested apart from the form.
 */
import { BILL_DIALOG_COPY as COPY } from "@/components/bills/BillDialog/BillDialog.copy";
import { amountFromText, textFromAmount } from "@/components/currency-input";
import { sameSchedule } from "@/lib/bills/bill-edit";
import {
  billCapAmount,
  defaultSetAside,
  type FundingHint,
  fundingHint,
} from "@/lib/bills/bill-funding";
import type { BillInput } from "@/lib/bills/bill-input";
import { nextDueOf, withDayOfMonth } from "@/lib/bills/bill-next-due";
import {
  type BillRepeat,
  cadenceOf,
  defaultSecondDay,
  isDayOfMonth,
  repeatOf,
} from "@/lib/bills/bill-repeat";
import type { ProjectedFrom } from "@/lib/bills/edit-projection";
import {
  type CalendarDay,
  calendarDayOfMonth,
  isCalendarDay,
} from "@/lib/dates";
import {
  type ExpensePaidFrom,
  paidFromFields,
  paidFromOf,
} from "@/lib/expenses/paid-from";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import type { Cadence } from "@/lib/schedule";

/** An edited Bill's schedule as its fields showed it when the form opened. */
interface LoadedSchedule extends Pick<
  BillForm,
  "firstDue" | "repeat" | "secondDay"
> {
  /** The stored cadence, which an untouched schedule saves unchanged. */
  cadence: Cadence;
  /** The day of the month `firstDue` stands for (`nextDueOf`). */
  dayOfMonth: number;
}

/** What the dialog's fields hold. */
export interface BillForm {
  name: string;
  amount: string;
  isFixed: boolean;
  repeat: BillRepeat;
  /** A new Bill's first due day; an edited one's next, from today on. */
  firstDue: string;
  secondDay: string;
  setAside: string;
  paidFrom: ExpensePaidFrom;
  /** Undefined on a new Bill; never changed by the fields. */
  loaded?: LoadedSchedule;
}

export type BillFormErrors = Partial<
  Record<"amount" | "firstDue" | "name" | "secondDay" | "setAside", string>
>;

/** An edited Bill's schedule as its fields first show it on `today`. */
function loadedSchedule(cadence: Cadence, today: CalendarDay): LoadedSchedule {
  const { dayOfMonth, nextDueOn, otherDay } = nextDueOf(cadence, today);
  return {
    cadence,
    dayOfMonth,
    firstDue: nextDueOn,
    repeat: repeatOf(cadence) ?? "month",
    secondDay: otherDay === undefined ? "" : String(otherDay),
  };
}

/** The form for a new Bill, or for editing `bill` on `today`. */
export function billFormOf(
  bill: BillInput | undefined,
  today: CalendarDay,
): BillForm {
  const loaded =
    bill === undefined ? undefined : loadedSchedule(bill.cadence, today);
  return {
    amount: bill === undefined ? "" : String(bill.periodAmount),
    firstDue: loaded?.firstDue ?? "",
    isFixed: bill?.isFixed ?? false,
    loaded,
    name: bill?.name ?? "",
    paidFrom: paidFromOf(bill ?? {}),
    repeat: loaded?.repeat ?? "month",
    secondDay: loaded?.secondDay ?? "",
    setAside: "",
  };
}

/** The second day of the month a twice-a-month Bill falls due on, as typed. */
function secondDayOf(form: BillForm): number {
  return form.secondDay.trim() === ""
    ? defaultSecondDay(form.firstDue)
    : Number(form.secondDay);
}

/**
 * The day of the month the form's due day stands for: the date's own, unless
 * it is still the one an edit opened with, which a shorter month may have
 * moved from the 31st, say, to the 28th.
 */
function dueDayOfMonth({ firstDue, loaded }: BillForm): number {
  return firstDue === loaded?.firstDue
    ? loaded.dayOfMonth
    : calendarDayOfMonth(firstDue);
}

/** Whether a twice-a-month form's second day is a day, and not its first. */
function hasValidSecondDay(form: BillForm): boolean {
  const secondDay = secondDayOf(form);
  return isDayOfMonth(secondDay) && secondDay !== dueDayOfMonth(form);
}

/**
 * The form's cadence, once its due day is a day. An edit that leaves the
 * schedule alone keeps the stored one, so saving never moves its anchor.
 */
export function formCadence(form: BillForm): Cadence | undefined {
  const { firstDue, loaded, repeat, secondDay } = form;
  if (
    firstDue === loaded?.firstDue &&
    repeat === loaded.repeat &&
    secondDay === loaded.secondDay
  ) {
    return loaded.cadence;
  }
  if (!isCalendarDay(firstDue)) return undefined;
  return repeat === "twiceMonthly" && !hasValidSecondDay(form)
    ? undefined
    : withDayOfMonth(
        cadenceOf(repeat, firstDue, secondDayOf(form)),
        dueDayOfMonth(form),
      );
}

/** The form's amount, once it is one above zero. */
export function formAmount(form: BillForm): number | undefined {
  const amount = amountFromText(form.amount);
  return amount !== undefined && amount > 0 ? amount : undefined;
}

/**
 * The form's errors. `today` bounds the due day, unless an edit leaves it as
 * it opened, the day before if midnight has passed since. `freeMoney` bounds
 * "Already set aside" on a new Bill, once the Ledger's free money is known.
 */
export function billFormErrors(
  form: BillForm,
  isEdit: boolean,
  today: CalendarDay,
  freeMoney: number | undefined,
  formatAmount: (amount: number) => string,
): BillFormErrors {
  const setAside = amountFromText(form.setAside) ?? 0;
  const cadence = formCadence(form);
  const amount = formAmount(form);
  const cap =
    cadence === undefined || amount === undefined
      ? undefined
      : billCapAmount(cadence, amount);
  return {
    ...(form.name.trim() === ""
      ? { name: FORM_ERRORS_COPY.requiredField({ field: COPY.nameLabel }) }
      : {}),
    ...(form.amount.trim() === ""
      ? {
          amount: FORM_ERRORS_COPY.requiredField({
            field: form.isFixed ? COPY.amountLabel : COPY.estimatedAmountLabel,
          }),
        }
      : formAmount(form) === undefined
        ? { amount: COPY.amountInvalid }
        : {}),
    ...(form.firstDue === ""
      ? {
          firstDue: FORM_ERRORS_COPY.requiredField({
            field: isEdit ? COPY.nextDueLabel : COPY.firstDueLabel,
          }),
        }
      : !isCalendarDay(form.firstDue)
        ? { firstDue: COPY.firstDueInvalid }
        : form.firstDue < today && form.firstDue !== form.loaded?.firstDue
          ? {
              firstDue: isEdit
                ? COPY.nextDueBeforeToday
                : COPY.firstDueBeforeToday,
            }
          : {}),
    ...(form.repeat === "twiceMonthly" &&
    isCalendarDay(form.firstDue) &&
    !hasValidSecondDay(form)
      ? { secondDay: COPY.secondDayInvalid }
      : {}),
    ...(!isEdit &&
    freeMoney !== undefined &&
    dollarsToWholeCents(setAside) > Math.max(0, dollarsToWholeCents(freeMoney))
      ? {
          setAside: COPY.setAsideAboveFree({
            amount: formatAmount(Math.max(0, freeMoney)),
          }),
        }
      : !isEdit &&
          cap !== undefined &&
          dollarsToWholeCents(setAside) > dollarsToWholeCents(cap)
        ? { setAside: COPY.setAsideAboveCap({ amount: formatAmount(cap) }) }
        : {}),
  };
}

/** What the dialog saves for a form with no errors. */
export function billInputOf(
  form: BillForm,
): (BillInput & { setAside: number }) | undefined {
  const cadence = formCadence(form);
  const periodAmount = formAmount(form);
  if (cadence === undefined || periodAmount === undefined) return undefined;
  const { cardId, payingAccountId } = paidFromFields(form.paidFrom);
  return {
    cadence,
    isFixed: form.isFixed,
    name: form.name.trim(),
    periodAmount,
    setAside: amountFromText(form.setAside) ?? 0,
    ...(cardId !== undefined ? { cardId } : {}),
    ...(payingAccountId !== undefined ? { payingAccountId } : {}),
  };
}

/** What the dialog shows beside the form, worked out from it. */
export interface FormFiguresContext {
  isEdit: boolean;
  /** The user has typed in "Already set aside", so it no longer follows its default. */
  setAsideTouched: boolean;
  freeMoney: number | undefined;
  /**
   * When editing: what the hint projects from, for the schedule and amount
   * in the form (`projectedFromAfterEdit`).
   */
  projectedFrom: ProjectedFrom | undefined;
  /** This month, as `YYYY-MM`. */
  month: string;
}

/**
 * "Already set aside" as shown: its default (the prorated amount capped at
 * the free money, design section 1a) on a new Bill until the user types in
 * it, else what was typed. And the funding hint: from what a new Bill would
 * start with, or from what an edited one held when this month began.
 */
export function formFigures(
  form: BillForm,
  {
    freeMoney,
    projectedFrom,
    isEdit,
    month,
    setAsideTouched,
  }: FormFiguresContext,
): { hint?: FundingHint; setAside: string } {
  const cadence = formCadence(form);
  const amount = formAmount(form);
  if (cadence === undefined || amount === undefined) {
    return { setAside: form.setAside };
  }
  const setAside =
    isEdit || setAsideTouched || freeMoney === undefined
      ? form.setAside
      : textFromAmount(defaultSetAside(cadence, amount, month, freeMoney));
  const held = isEdit
    ? (projectedFrom?.({ cadence, periodAmount: amount }) ?? 0)
    : (amountFromText(setAside) ?? 0);
  return { hint: fundingHint(cadence, amount, held, month), setAside };
}

/**
 * When the form names a new schedule (`editBillIn`), how many edited
 * payments the edit replaces: every payment not posted yet is re-planned,
 * edited or skipped, so the dialog says so. `undefined` on the same
 * schedule.
 */
export function replannedEdited(
  form: BillForm,
  before: Cadence | undefined,
  editedUpcoming: number,
  today: CalendarDay,
): number | undefined {
  const cadence = formCadence(form);
  return before === undefined ||
    cadence === undefined ||
    sameSchedule(before, cadence, today)
    ? undefined
    : editedUpcoming;
}
