import { EDIT_TRANSACTION_DIALOG_COPY } from "@/components/ledger-transactions/EditTransactionDialog/EditTransactionDialog.copy";
import {
  GOAL_PICKER_FIELD_COPY,
  type GoalPickerOption,
  offeredGoalChoice,
} from "@/components/ledger-transactions/GoalPickerField";
import {
  type CalendarDay,
  formatCalendarDay,
  isCalendarDay,
} from "@/lib/calendar-day";
import { isEarmarkFrozenOn } from "@/lib/earmarks/earmark-lock";

interface EditEarmarkInput {
  /** The goals the dialog offers; none means no "For" field. */
  goals: GoalPickerOption[];
  /** The goal picked, "" for all goals. */
  goalId: string;
  initialDate: CalendarDay;
  /** The date as typed, which may not be a valid day yet. */
  date: string;
  /** The goal the deposit is for as stored, "" for all goals. */
  initialGoalId: string;
  /** The ledger's latest move out (`latestMoveOut`, #991). */
  frozenThrough: CalendarDay | undefined;
}

export interface EditEarmark {
  /** The choice "For" shows, and saves. */
  shownGoalId: string;
  /** What the save writes: nothing unless the choice changed. */
  earmarkEdit: { earmarkGoalId?: string | null };
  /** Why "For" is locked, when it is. */
  goalHint?: string;
  /** Why the date can't change, when it can't. */
  dateError?: string;
}

/**
 * The goal an edited deposit is for (#981), and what the dialog lets change
 * near a move out (#991). A goal picked and then closed or deleted elsewhere
 * falls back to the stored one, so a save never drops an earmark the user
 * didn't; and the earmark is written only when changed, so one left alone
 * stays as stored, even naming a goal that has since moved or closed. On or
 * before the ledger's latest move out, as stored or as re-dated, the deposit
 * keeps what it is for, and a deposit for one goal can't be re-dated into or
 * out of that span. The service refuses the same (`checkEarmarkEdit`).
 */
export function editEarmarkOf({
  goals,
  goalId,
  initialDate,
  date,
  initialGoalId,
  frozenThrough,
}: EditEarmarkInput): EditEarmark {
  const goalLocked =
    isEarmarkFrozenOn(initialDate, frozenThrough) ||
    (isCalendarDay(date) && isEarmarkFrozenOn(date, frozenThrough));
  const shownGoalId =
    !goalLocked && (goalId === "" || goals.some((goal) => goal.id === goalId))
      ? goalId
      : offeredGoalChoice(goals, initialGoalId);
  const earmarkEdit =
    goals.length > 0 && shownGoalId !== initialGoalId
      ? { earmarkGoalId: shownGoalId === "" ? null : shownGoalId }
      : {};
  if (frozenThrough === undefined || !goalLocked) {
    return { shownGoalId, earmarkEdit };
  }
  const moveDay = formatCalendarDay(frozenThrough);
  const redatesEarmark = initialGoalId !== "" && date !== initialDate;
  return {
    shownGoalId,
    earmarkEdit,
    goalHint: GOAL_PICKER_FIELD_COPY.earmarkFrozenHint(moveDay),
    ...(redatesEarmark
      ? {
          dateError:
            EDIT_TRANSACTION_DIALOG_COPY.earmarkDateFrozenError(moveDay),
        }
      : {}),
  };
}
