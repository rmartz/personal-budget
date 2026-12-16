import type {
  InputDraftSnapshot,
  SaveStatus,
} from "@/lib/reconciliation/input-draft-store";
import type { InputValues } from "@/lib/reconciliation/input-fields";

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
