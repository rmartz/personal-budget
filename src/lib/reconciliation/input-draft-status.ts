import type {
  Draft,
  InputDraftSnapshot,
  SaveStatus,
} from "@/lib/reconciliation/input-drafts";
import type {
  InputFieldKey,
  InputValues,
} from "@/lib/reconciliation/input-fields";

/**
 * The month's status line: a failure in any month first, since a month left
 * behind has no other place to show one, then a save under way.
 */
export function saveStatus(
  snapshot: InputDraftSnapshot,
  month: string,
): SaveStatus {
  const failed = Object.values(snapshot.drafts).some((drafts) =>
    Object.values(drafts).some((d) => d.status === "failed"),
  );
  if (failed) return "failed";
  const drafts = Object.values(snapshot.drafts[month] ?? {});
  if (drafts.some((d) => d.status === "pending" || d.status === "saving")) {
    return "saving";
  }
  return snapshot.savedMonths.has(month) ? "saved" : "idle";
}

/**
 * How one field's latest edit is saving, for the mark beside it. `edit` tells
 * one edit's mark from the next.
 */
export interface FieldSave {
  edit: number;
  state: "failed" | "saved" | "saving";
}

/** Where a field's draft stands, for its mark. */
function draftSaveState(draft: Draft): FieldSave["state"] {
  switch (draft.status) {
    case "failed":
      return "failed";
    case "stored":
      return "saved";
    default:
      return "saving";
  }
}

/**
 * The month's fields with an edit saving, refused, or just saved, by field.
 * An edit counts as saved once it is stored, and stays so for a moment after
 * the stored inputs catch up with it.
 */
export function fieldSaves(
  snapshot: InputDraftSnapshot,
  month: string,
): Record<InputFieldKey, FieldSave> {
  const justSaved = Object.entries(snapshot.justSaved[month] ?? {}).map(
    ([key, edit]): [InputFieldKey, FieldSave] => [
      key,
      { edit, state: "saved" },
    ],
  );
  const drafts = Object.entries(snapshot.drafts[month] ?? {}).map(
    ([key, draft]): [InputFieldKey, FieldSave] => [
      key,
      { edit: draft.edit, state: draftSaveState(draft) },
    ],
  );
  return Object.fromEntries([...justSaved, ...drafts]);
}

/** The month's edits by field, for laying over its stored inputs. */
export function draftValues(
  snapshot: InputDraftSnapshot,
  month: string,
): InputValues {
  return Object.fromEntries(
    Object.entries(snapshot.drafts[month] ?? {}).map(([key, draft]) => [
      key,
      draft.value,
    ]),
  );
}
