import { EDIT_SAVINGS_GOAL_DIALOG_COPY } from "@/components/savings-goals/copy";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

/** Edit goal's fields as entered, for `editGoalErrors`. */
export interface EditGoalEntry {
  /** "Already saved"'s error (`alreadySavedError`), if it has one. */
  alreadySaved: string | undefined;
  /** The name, trimmed. */
  name: string;
  /** The target as typed. */
  target: string;
}

/** Each field's error, if it has one; the goal saves only with none. */
export function editGoalErrors({
  alreadySaved,
  name,
  target,
}: EditGoalEntry): Record<
  "alreadySaved" | "name" | "target",
  string | undefined
> {
  const parsed = Number(target);
  return {
    alreadySaved,
    name:
      name === ""
        ? FORM_ERRORS_COPY.requiredField({
            field: EDIT_SAVINGS_GOAL_DIALOG_COPY.nameLabel,
          })
        : undefined,
    target:
      target.trim() === ""
        ? FORM_ERRORS_COPY.requiredField({
            field: EDIT_SAVINGS_GOAL_DIALOG_COPY.targetAmountLabel,
          })
        : isNaN(parsed) || parsed <= 0
          ? EDIT_SAVINGS_GOAL_DIALOG_COPY.targetAmountInvalid
          : undefined,
  };
}
