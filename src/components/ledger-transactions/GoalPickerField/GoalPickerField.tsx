"use client";

import { useId } from "react";

import { FieldLabel } from "@/components/field-label/FieldLabel";
import { GOAL_PICKER_FIELD_COPY } from "@/components/ledger-transactions/GoalPickerField/GoalPickerField.copy";
import { Select } from "@/components/ui/select";
import { canSpendFromBudgetOn } from "@/lib/budgets/budget-figures";
import { type CalendarDay, formatCalendarDay } from "@/lib/calendar-day";

/** What a picker option is: a budget or a goal proper (#759). */
export type GoalPickerKind = "budget" | "goal";

/** A budget or goal a transaction can name in its `goalId`. */
export interface GoalPickerOption {
  id: string;
  name: string;
  kind: GoalPickerKind;
  /** The day it was created; see `checksStartDay`. */
  createdAt?: CalendarDay;
}

export interface GoalPickerFieldProps {
  /** The field's label, from the caller's copy ("From budget", "For"). */
  label: string;
  /** The budgets and goals to pick from; only those of `kinds` are shown. */
  options: GoalPickerOption[];
  kinds: readonly GoalPickerKind[];
  /** The picked option's id, or "" for none. */
  value: string;
  onChange: (id: string) => void;
  /** The transaction's date, checked against `createdAt` when asked. */
  date: CalendarDay;
  /**
   * Refuse an option created after `date`. Spending from a budget needs this;
   * an earmarked deposit counts whatever its date, so it leaves this off.
   */
  checksStartDay?: boolean;
  /** The empty choice's text: "None" unless the caller names it. */
  noneLabel?: string;
  /** Shows the choice without letting it change. */
  disabled?: boolean;
  /** A note under the field, such as why it is disabled. */
  hint?: string;
}

/** A budget's or goal's picker option: its kind follows `refills`. */
export function goalPickerOptionOf(record: {
  id: string;
  name: string;
  createdAt?: CalendarDay;
  refills?: true;
}): GoalPickerOption {
  return {
    id: record.id,
    name: record.name,
    kind: record.refills === true ? "budget" : "goal",
    createdAt: record.createdAt,
  };
}

/** The options a picker shows: those of the given kinds, in order. */
export function goalPickerOptionsOf(
  options: GoalPickerOption[],
  kinds: readonly GoalPickerKind[],
): GoalPickerOption[] {
  return options.filter((option) => kinds.includes(option.kind));
}

/**
 * Whether `id` ("" for none) can take a transaction on `date`: none always
 * can, and with `checksStartDay` an option only from the day it was created,
 * as the field shows.
 */
export function isGoalChoiceValid(
  options: GoalPickerOption[],
  id: string,
  date: CalendarDay,
  { checksStartDay = false }: { checksStartDay?: boolean } = {},
): boolean {
  const option = options.find((o) => o.id === id);
  return (
    !checksStartDay ||
    option === undefined ||
    canSpendFromBudgetOn(option, date)
  );
}

/** `id` if it is among `options`, else "" for none: a picked option that
 * has gone (deleted elsewhere) shows as None, so it submits as none. */
export function offeredGoalChoice(
  options: GoalPickerOption[],
  id: string,
): string {
  return options.some((o) => o.id === id) ? id : "";
}

/**
 * Picks the budget or goal a transaction names, if any: "From budget" on an
 * expense (#759), and reusable for a deposit's earmark (#981).
 */
export function GoalPickerField({
  label,
  options,
  kinds,
  value,
  onChange,
  date,
  checksStartDay = false,
  noneLabel = GOAL_PICKER_FIELD_COPY.none,
  disabled = false,
  hint,
}: GoalPickerFieldProps) {
  const selectId = useId();
  const errorId = `${selectId}-error`;
  const hintId = `${selectId}-hint`;
  const shown = goalPickerOptionsOf(options, kinds);
  const picked = shown.find((option) => option.id === value);
  const tooEarly =
    checksStartDay &&
    picked?.createdAt !== undefined &&
    !canSpendFromBudgetOn(picked, date)
      ? GOAL_PICKER_FIELD_COPY.tooEarly(
          picked.name,
          formatCalendarDay(picked.createdAt),
        )
      : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={selectId} optional>
        {label}
      </FieldLabel>
      <Select
        id={selectId}
        value={value}
        aria-invalid={tooEarly !== undefined}
        disabled={disabled}
        // Unset, it shows its default as muted placeholder text (#1084).
        className={value === "" ? "text-muted-foreground" : undefined}
        aria-describedby={
          [
            ...(hint !== undefined ? [hintId] : []),
            ...(tooEarly !== undefined ? [errorId] : []),
          ].join(" ") || undefined
        }
        onChange={(e) => {
          onChange(e.target.value);
        }}
      >
        <option value="" className="text-muted-foreground">
          {noneLabel}
        </option>
        {shown.map((option) => (
          <option key={option.id} value={option.id} className="text-foreground">
            {option.name}
          </option>
        ))}
      </Select>
      {hint !== undefined && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {tooEarly !== undefined && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {tooEarly}
        </p>
      )}
    </div>
  );
}
