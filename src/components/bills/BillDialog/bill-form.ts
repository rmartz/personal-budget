/**
 * The Bill dialog's form, as typed, and how it is checked and turned into
 * what the dialog saves. Pure, so the rules are tested apart from the form.
 */
import {
  formCadence,
  isRescheduled,
  loadedSchedule,
  type ScheduleForm,
} from "@/components/bills/BillDialog/bill-form-schedule";
import { BILL_DIALOG_COPY as COPY } from "@/components/bills/BillDialog/BillDialog.copy";
import { amountFromText, textFromAmount } from "@/components/currency-input";
import {
  billCapAmount,
  defaultSetAside,
  type FundingHint,
  fundingHint,
} from "@/lib/bills/bill-funding";
import type { BillInput } from "@/lib/bills/bill-input";
import type { ProjectedFrom } from "@/lib/bills/edit-projection";
import { type CalendarDay, isCalendarDay } from "@/lib/dates";
import {
  type ExpensePaidFrom,
  paidFromFields,
  paidFromOf,
} from "@/lib/expenses/paid-from";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import type { Cadence } from "@/lib/schedule";

/** What the dialog's fields hold. */
export interface BillForm extends ScheduleForm {
  name: string;
  amount: string;
  isFixed: boolean;
  setAside: string;
  paidFrom: ExpensePaidFrom;
}

export type BillFormErrors = Partial<
  Record<
    "amount" | "firstDue" | "ledger" | "name" | "secondDay" | "setAside",
    string
  >
>;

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
    // Most Bills are the same every time, so a new one starts so (#1346).
    isFixed: bill?.isFixed ?? true,
    loaded,
    name: bill?.name ?? "",
    paidFrom: paidFromOf(bill ?? {}),
    repeat: loaded?.repeat ?? "month",
    secondDay: loaded?.secondDay ?? "",
    setAside: "",
  };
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
            field: COPY.nextDueLabel,
          }),
        }
      : !isCalendarDay(form.firstDue)
        ? { firstDue: COPY.nextDueInvalid }
        : form.firstDue < today && form.firstDue !== form.loaded?.firstDue
          ? { firstDue: COPY.nextDueBeforeToday }
          : {}),
    ...(form.repeat === "twiceMonthly" &&
    isCalendarDay(form.firstDue) &&
    cadence === undefined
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
  const edited = isEdit
    ? projectedFrom?.({ cadence, periodAmount: amount })
    : undefined;
  const held = isEdit
    ? (edited?.projectedFromAmount ?? 0)
    : (amountFromText(setAside) ?? 0);
  return {
    hint: fundingHint(
      cadence,
      amount,
      held,
      month,
      edited?.projectedChangesCents,
    ),
    setAside,
  };
}

/**
 * Whether the edited `bill` may need less than before: at a lower amount, or
 * on a new schedule, which can need less even at a higher one (#1376).
 */
export function mayNeedLess(
  form: BillForm,
  bill: BillInput,
  today: CalendarDay,
): boolean {
  return (
    (formAmount(form) ?? Infinity) < bill.periodAmount ||
    isRescheduled(form, bill.cadence, today)
  );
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
  return before !== undefined && isRescheduled(form, before, today)
    ? editedUpcoming
    : undefined;
}
