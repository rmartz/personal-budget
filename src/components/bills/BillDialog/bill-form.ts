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
import {
  type BillRepeat,
  cadenceOf,
  defaultSecondDay,
  isDayOfMonth,
  repeatOf,
} from "@/lib/bills/bill-repeat";
import type { BillScheduleEdit } from "@/lib/bills/edit-projection";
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

/** What the dialog's fields hold. */
export interface BillForm {
  name: string;
  amount: string;
  isFixed: boolean;
  repeat: BillRepeat;
  firstDue: string;
  secondDay: string;
  setAside: string;
  paidFrom: ExpensePaidFrom;
}

export type BillFormErrors = Partial<
  Record<"amount" | "firstDue" | "name" | "secondDay" | "setAside", string>
>;

/** The form for a new Bill, or for editing `bill`. */
export function billFormOf(bill: BillInput | undefined): BillForm {
  return {
    amount: bill === undefined ? "" : String(bill.periodAmount),
    firstDue: bill?.cadence.anchorOn ?? "",
    isFixed: bill?.isFixed ?? false,
    name: bill?.name ?? "",
    paidFrom: paidFromOf(bill ?? {}),
    repeat:
      (bill === undefined ? undefined : repeatOf(bill.cadence)) ?? "month",
    secondDay:
      bill?.cadence.unit === "twiceMonthly"
        ? String(bill.cadence.secondDay)
        : "",
    setAside: "",
  };
}

/** The day the second payment of a twice-a-month Bill falls on, as typed. */
function secondDayOf(form: BillForm): number {
  return form.secondDay.trim() === ""
    ? defaultSecondDay(form.firstDue)
    : Number(form.secondDay);
}

/** The form's cadence, once its first due day is a day. */
export function formCadence(form: BillForm): Cadence | undefined {
  if (!isCalendarDay(form.firstDue)) return undefined;
  const secondDay = secondDayOf(form);
  return form.repeat === "twiceMonthly" &&
    (!isDayOfMonth(secondDay) ||
      secondDay === calendarDayOfMonth(form.firstDue))
    ? undefined
    : cadenceOf(form.repeat, form.firstDue, secondDay);
}

/** The form's amount, once it is one above zero. */
export function formAmount(form: BillForm): number | undefined {
  const amount = amountFromText(form.amount);
  return amount !== undefined && amount > 0 ? amount : undefined;
}

/**
 * The form's errors. `today` bounds a new Bill's first due day; an edit
 * keeps a first due day in the past. `freeMoney` bounds "Already set aside"
 * on a new Bill, once the Ledger's free money is known.
 */
export function billFormErrors(
  form: BillForm,
  isEdit: boolean,
  today: CalendarDay,
  freeMoney: number | undefined,
  formatAmount: (amount: number) => string,
): BillFormErrors {
  const setAside = amountFromText(form.setAside) ?? 0;
  const secondDay = secondDayOf(form);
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
      ? { amount: FORM_ERRORS_COPY.requiredField({ field: COPY.amountLabel }) }
      : formAmount(form) === undefined
        ? { amount: COPY.amountInvalid }
        : {}),
    ...(form.firstDue === ""
      ? {
          firstDue: FORM_ERRORS_COPY.requiredField({
            field: COPY.firstDueLabel,
          }),
        }
      : !isCalendarDay(form.firstDue)
        ? { firstDue: COPY.firstDueInvalid }
        : !isEdit && form.firstDue < today
          ? { firstDue: COPY.firstDueBeforeToday }
          : {}),
    ...(form.repeat === "twiceMonthly" &&
    isCalendarDay(form.firstDue) &&
    (!isDayOfMonth(secondDay) ||
      secondDay === calendarDayOfMonth(form.firstDue))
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

/** What an edited Bill projects from, for a schedule and amount. */
export type ProjectedFrom = (edit: BillScheduleEdit) => number;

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
 * How many edited payments an edit replaces: those that haven't posted, once
 * the form names a new schedule (`editBillIn`), so the dialog can say so.
 */
export function replacedEditedCount(
  form: BillForm,
  before: Cadence | undefined,
  editedUpcoming: number,
  today: CalendarDay,
): number {
  const cadence = formCadence(form);
  return before === undefined ||
    cadence === undefined ||
    sameSchedule(before, cadence, today)
    ? 0
    : editedUpcoming;
}
