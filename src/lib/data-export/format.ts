import type { CalendarDay } from "@/lib/dates";
import type { StoredUserData } from "@/lib/user-data";

/**
 * The file a user's data export is downloaded as: everything stored under
 * `users/${uid}`, exactly as stored, wrapped with what identifies the file.
 * `data` is raw — never parsed or converted — so records today's schema
 * would drop or rewrite survive the round trip, and a person can hand-edit
 * the file to work around a breaking schema change before restoring it.
 */

export const DATA_EXPORT_FORMAT = "personal-budget-export";

/** Bump when the envelope below changes shape, not when `data` does. */
export const DATA_EXPORT_VERSION = 1;

export interface DataExport {
  format: typeof DATA_EXPORT_FORMAT;
  version: typeof DATA_EXPORT_VERSION;
  /** When the export was taken, as an ISO 8601 UTC timestamp. */
  exportedAt: string;
  /** `users/${uid}` as stored; `{}` when the user has no data. */
  data: StoredUserData;
}

export function dataExportFilename(day: CalendarDay): string {
  return `${DATA_EXPORT_FORMAT}-${day}.json`;
}
