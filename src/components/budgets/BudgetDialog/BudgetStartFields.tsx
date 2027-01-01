"use client";

import { AdvancedSection } from "@/components/advanced-section/AdvancedSection";
import {
  type BudgetForm,
  type BudgetFormErrors,
  formCadence,
  twoWeekStarts,
} from "@/components/budgets/BudgetDialog/budget-form";
import { BUDGET_DIALOG_COPY as COPY } from "@/components/budgets/BudgetDialog/BudgetDialog.copy";
import { GoalFormField } from "@/components/savings-goals/GoalFormField";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { isFasterRepeat } from "@/lib/budgets/budget-repeat";
import {
  type CalendarDay,
  formatCalendarDayNear,
  isCalendarDay,
} from "@/lib/dates";
import { formatOrdinal } from "@/lib/formatters";
import { periodContaining } from "@/lib/schedule";

export interface BudgetStartFieldsProps {
  idPrefix: string;
  form: BudgetForm;
  errors: BudgetFormErrors;
  today: CalendarDay;
  onChange: (
    change: Partial<
      Pick<BudgetForm, "firstDay" | "secondDay" | "startOn" | "weekday">
    >,
  ) => void;
}

/** The start the fields will save, or "" while it isn't valid. */
function startSummary(form: BudgetForm, today: CalendarDay): string {
  const { repeat } = form;
  if (!isFasterRepeat(repeat) || formCadence(form, today) === undefined)
    return "";
  switch (repeat) {
    case "twiceMonthly":
      return COPY.startSummary.twiceMonthly({
        first: formatOrdinal(Number(form.firstDay)),
        second: formatOrdinal(Number(form.secondDay)),
      });
    case "twoWeeks":
      return isCalendarDay(form.startOn)
        ? COPY.startSummary.twoWeeks({
            day: formatCalendarDayNear(form.startOn, today),
          })
        : "";
    case "week":
      return COPY.startSummary.week({ weekday: form.weekday });
  }
}

/** The 2 weeks `today` is in, once a start is picked. */
function currentPeriodNote(form: BudgetForm, today: CalendarDay) {
  const cadence = formCadence(form, today);
  const period =
    cadence === undefined ? undefined : periodContaining(cadence, today);
  return period === undefined
    ? undefined
    : COPY.startDateNote({
        end: formatCalendarDayNear(period.end, today),
        start: formatCalendarDayNear(period.start, today),
      });
}

/**
 * When a Budget that repeats faster than monthly starts each time (#1307),
 * under Advanced: its default suits most, and the closed line says it.
 */
export function BudgetStartFields({
  idPrefix,
  form,
  errors,
  today,
  onChange,
}: BudgetStartFieldsProps) {
  const weekdayId = `${idPrefix}-weekday`;
  const startNoteId = `${idPrefix}-start-note`;
  const startNote = currentPeriodNote(form, today);
  const starts = twoWeekStarts(today);
  return (
    <AdvancedSection
      hasError={
        errors.firstDay !== undefined ||
        errors.secondDay !== undefined ||
        errors.startOn !== undefined
      }
      summary={startSummary(form, today)}
    >
      {form.repeat === "week" && (
        <div className="flex flex-col gap-1">
          <Label htmlFor={weekdayId}>{COPY.weekdayLabel}</Label>
          <Select
            id={weekdayId}
            value={String(form.weekday)}
            onChange={(e) => {
              onChange({ weekday: Number(e.target.value) });
            }}
          >
            {COPY.weekdays.map((weekday, index) => (
              <option key={weekday} value={index}>
                {weekday}
              </option>
            ))}
          </Select>
        </div>
      )}
      {form.repeat === "twoWeeks" && (
        <GoalFormField
          id={`${idPrefix}-start`}
          label={COPY.startDateLabel}
          type="date"
          min={starts.first}
          max={starts.last}
          placeholder={COPY.startDatePlaceholder}
          value={form.startOn}
          aria-describedby={startNote === undefined ? undefined : startNoteId}
          note={
            startNote !== undefined && (
              <p id={startNoteId} className="text-xs text-muted-foreground">
                {startNote}
              </p>
            )
          }
          error={errors.startOn}
          onValueChange={(startOn) => {
            onChange({ startOn });
          }}
        />
      )}
      {form.repeat === "twiceMonthly" && (
        <>
          <GoalFormField
            id={`${idPrefix}-first-day`}
            label={COPY.firstDayLabel}
            inputMode="numeric"
            value={form.firstDay}
            error={errors.firstDay}
            onValueChange={(firstDay) => {
              onChange({ firstDay });
            }}
          />
          <GoalFormField
            id={`${idPrefix}-second-day`}
            label={COPY.secondDayLabel}
            inputMode="numeric"
            value={form.secondDay}
            error={errors.secondDay}
            onValueChange={(secondDay) => {
              onChange({ secondDay });
            }}
          />
        </>
      )}
    </AdvancedSection>
  );
}
