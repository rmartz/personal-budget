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
  /**
   * The release (commit) of the app that wrote the export, when known. `data`
   * has no schema version of its own yet (#744), so this is what says which
   * schema it is in.
   */
  appRelease?: string;
  /** `users/${uid}` as stored; `{}` when the user has no data. */
  data: StoredUserData;
}

/**
 * The largest export served. Vercel caps a function's response at 4.5 MB;
 * stopping short of it gives the caller a clear error instead of the
 * platform's.
 */
export const MAX_DATA_EXPORT_BYTES = 4_000_000;

/** The export is over `MAX_DATA_EXPORT_BYTES`; `bytes` when it was measured. */
export class DataExportTooLargeError extends Error {
  constructor(bytes?: number) {
    super(
      `The export is ${bytes === undefined ? "" : `${String(bytes)} bytes, `}over the ${String(MAX_DATA_EXPORT_BYTES)}-byte limit`,
    );
    this.name = "DataExportTooLargeError";
  }
}

/**
 * An export's size against `MAX_DATA_EXPORT_BYTES`: its text escaped as a
 * JSON string, as the MCP tool sends it, which is larger than the file. One
 * measure then covers both the download and the tool.
 */
export function dataExportBytes(text: string): number {
  return new TextEncoder().encode(JSON.stringify(text)).byteLength;
}

// Room for the release a later export stamps in place of the file's own: a
// commit SHA is 40 characters.
const RELEASE_ALLOWANCE = "x".repeat(64);

/**
 * Whether the account could still be exported once `exported` is restored,
 * so a restore never leaves the user without a backup.
 */
export function isExportableAfterRestore(exported: DataExport): boolean {
  const next = serializeDataExport({
    ...exported,
    appRelease: RELEASE_ALLOWANCE,
  });
  return dataExportBytes(next) <= MAX_DATA_EXPORT_BYTES;
}

/** The export as its file's text: indented, since people may hand-edit it. */
export function serializeDataExport(exported: DataExport): string {
  return JSON.stringify(exported, null, 2);
}

export function dataExportFilename(day: CalendarDay): string {
  return `${DATA_EXPORT_FORMAT}-${day}.json`;
}
