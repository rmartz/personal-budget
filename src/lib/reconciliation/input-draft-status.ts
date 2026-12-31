import type { CalendarDay } from "@/lib/calendar-day";
import type {
  Draft,
  InputDraftSnapshot,
  SaveStatus,
} from "@/lib/reconciliation/input-drafts";
import type {
  AmountGroup,
  InputFieldKey,
  InputValues,
} from "@/lib/reconciliation/input-fields";

/**
 * What the month's status announces: a save under way, else that edits were
 * saved, for as long as their marks show it. If it lasted longer, a Bill
 * amount that couldn't be saved would seem to be (#1338). A failure is left to
 * its toast (`saveFailures`), so it is not announced twice.
 */
export function saveStatus(
  snapshot: InputDraftSnapshot,
  month: string,
): SaveStatus {
  return announcedStatus(Object.values(fieldSaves(snapshot, month)));
}

/**
 * What the month's status announces with its Bill amounts' saves (#1291)
 * counted in. A Bill's failure is left to its toast. A balance's failure
 * arrives as `idle`, so a Bill saved after it is still announced.
 */
export function saveStatusWithBills(
  status: SaveStatus,
  billSaves: readonly FieldSave[],
): SaveStatus {
  if (status === "saving" || billSaves.length === 0) return status;
  return announcedStatus(billSaves);
}

function announcedStatus(saves: readonly FieldSave[]): SaveStatus {
  const has = (...states: FieldSave["state"][]) =>
    saves.some(({ state }) => states.includes(state));
  if (has("pending", "saving")) return "saving";
  if (has("failed")) return "idle";
  return has("saved") ? "saved" : "idle";
}

/**
 * Each month with edits that couldn't be stored, the month shown or not, with
 * those edits' numbers: a new failure changes them, so it shows again.
 */
export function saveFailures(
  snapshot: InputDraftSnapshot,
): Record<string, number[]> {
  return Object.fromEntries(
    Object.entries(snapshot.drafts)
      .map(([month, drafts]): [string, number[]] => [
        month,
        Object.values(drafts)
          .filter((d) => d.status === "failed")
          .map((d) => d.edit),
      ])
      .filter(([, edits]) => edits.length > 0),
  );
}

/**
 * How one field's latest edit is saving, for the mark beside it: `pending`
 * while it waits to be sent (typing has not paused, or the month's last save
 * is still out), `saving` once sent. `edit` tells one edit's mark from the
 * next.
 */
export interface FieldSave {
  edit: number;
  state: "failed" | "pending" | "saved" | "saving";
}

/** Where a field's draft stands, for its mark. */
function draftSaveState(draft: Draft): FieldSave["state"] {
  switch (draft.status) {
    case "failed":
      return "failed";
    case "pending":
      return "pending";
    case "saving":
      return "saving";
    case "stored":
      return "saved";
  }
}

/**
 * The month's fields with an edit waiting, saving, refused, or just saved, by
 * field.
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

/**
 * The day each edit in `group` was made, by id. An edit that leaves the value
 * as it was is listed too.
 */
export function draftDays(
  snapshot: InputDraftSnapshot,
  month: string,
  group: AmountGroup,
): Record<string, CalendarDay> {
  return Object.fromEntries(
    Object.entries(snapshot.drafts[month] ?? {}).flatMap(([key, { day }]) => {
      const [editedGroup, id] = key.split("/");
      return editedGroup === group && id ? [[id, day]] : [];
    }),
  );
}
