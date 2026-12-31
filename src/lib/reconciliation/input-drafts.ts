import type { CalendarDay } from "@/lib/calendar-day";
import type {
  InputFieldKey,
  InputValue,
} from "@/lib/reconciliation/input-fields";
import type { ReconciliationPatch } from "@/lib/reconciliation/reconciliation-patch";

/**
 * Where an edit is: waiting to be sent, being sent, refused or lost, or
 * stored at `storedAt` but not yet seen in the month's stored inputs.
 */
export type DraftState =
  | { status: "failed" }
  | { status: "pending" }
  | { status: "saving" }
  | { status: "stored"; storedAt: Date };

export type Draft = DraftState & {
  /** The user's day it was made, which a later retry keeps (#1352). */
  day: CalendarDay;
  /** Which edit of the field this is; a response for an older one is ignored. */
  edit: number;
  value: InputValue;
};

/** The edits of each month, keyed by `YYYY-MM`, then by field. */
export type MonthDrafts = Record<string, Record<InputFieldKey, Draft>>;

/** How the month's edits stand, for its status announcement. */
export type SaveStatus = "idle" | "saved" | "saving";

export type SendPatch = (
  month: string,
  patch: ReconciliationPatch,
  options: {
    keepalive: boolean;
    /** When the edits were stored after all, if they were by its turn. */
    storedAt?: () => Date | undefined;
  },
) => Promise<Date>;

export interface InputDraftSnapshot {
  drafts: MonthDrafts;
  /**
   * Fields whose last edit the stored inputs have just caught up with, by
   * month and field, with that edit's number. Each is kept for
   * `SAVED_MARK_MS`, so the field can show it was saved.
   */
  justSaved: Record<string, Record<InputFieldKey, number>>;
  /** Months whose edits the server refused because the month has ended. */
  refusedMonths: ReadonlySet<string>;
}

/** A month's drafts with `map` applied to each. */
export function mapDrafts(
  drafts: Record<InputFieldKey, Draft>,
  map: (draft: Draft, key: InputFieldKey) => Draft,
): Record<InputFieldKey, Draft> {
  return Object.fromEntries(
    Object.entries(drafts).map(([key, draft]) => [key, map(draft, key)]),
  );
}
