import { z } from "zod";

import {
  DATA_EXPORT_FORMAT,
  DATA_EXPORT_VERSION,
  type DataExport,
} from "@/lib/data-export/format";
import { isIsoMonth } from "@/lib/dates";

/**
 * Reads an export file back for a restore, refusing anything that is not a
 * well-formed export of a supported version, or that the database could not
 * store exactly as written. `data` is otherwise left raw, so a hand-edited
 * file restores exactly what it says. Used by both the browser (to check a
 * file before asking to confirm) and the server (which never trusts that).
 */

/** Why a file can't be restored. */
export type DataExportProblem =
  "not-an-export" | "not-json" | "unstorable" | "unsupported-version";

export type ParsedDataExport =
  | { ok: true; value: DataExport }
  | { ok: false; problem: DataExportProblem; detail: string };

/** The Realtime Database's deepest nesting, counting `users/{uid}` itself. */
const MAX_DEPTH = 30;
const MAX_KEY_BYTES = 768;
// Firebase refuses these in a key, as well as ASCII control characters.
const FORBIDDEN_KEY_CHARACTERS = /[.#$[\]/]/;

const envelopeSchema = z.object({
  appRelease: z.string().optional(),
  data: z.record(z.string(), z.unknown()),
  exportedAt: z.iso.datetime(),
  format: z.literal(DATA_EXPORT_FORMAT),
  version: z.number(),
});

function hasControlCharacter(key: string): boolean {
  for (let index = 0; index < key.length; index++) {
    const code = key.charCodeAt(index);
    if (code < 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/** Whether the Realtime Database can store `key` as one path segment. */
export function isStorableKey(key: string): boolean {
  return (
    key.length > 0 &&
    !FORBIDDEN_KEY_CHARACTERS.test(key) &&
    !hasControlCharacter(key) &&
    new TextEncoder().encode(key).byteLength <= MAX_KEY_BYTES
  );
}

/** Why Firebase could not store `value` as given, or undefined if it can. */
function unstorableReason(
  value: unknown,
  path: string,
  depth: number,
): string | undefined {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return undefined;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? undefined : `${path} is not a number`;
  }
  if (typeof value !== "object") {
    return `${path} is not a JSON value`;
  }
  if (depth > MAX_DEPTH) {
    return `${path} is nested more than ${String(MAX_DEPTH)} levels deep`;
  }
  for (const [key, child] of Object.entries(value)) {
    if (!isStorableKey(key)) {
      return `${path} has a key the database can't store: ${JSON.stringify(key)}`;
    }
    const reason = unstorableReason(child, `${path}/${key}`, depth + 1);
    if (reason !== undefined) {
      return reason;
    }
  }
  return undefined;
}

/**
 * What `firebase/database.rules.json` would refuse. The Admin SDK skips the
 * rules, so a restore checks their `.validate`s here: a reconciliation's key
 * must be a `YYYY-MM` month.
 */
function ruleViolation(data: Record<string, unknown>): string | undefined {
  const reconciliations = data["reconciliations"];
  if (typeof reconciliations !== "object" || reconciliations === null) {
    return undefined;
  }
  const badMonth = Object.keys(reconciliations).find(
    (month) => !isIsoMonth(month),
  );
  return badMonth === undefined
    ? undefined
    : `data/reconciliations has a key that isn't a YYYY-MM month: ${JSON.stringify(badMonth)}`;
}

export function parseDataExport(value: unknown): ParsedDataExport {
  const envelope = envelopeSchema.safeParse(value);
  if (!envelope.success) {
    return {
      ok: false,
      problem: "not-an-export",
      detail: envelope.error.issues[0]?.message ?? "Not an export file",
    };
  }
  const { appRelease, data, exportedAt, format, version } = envelope.data;
  if (version !== DATA_EXPORT_VERSION) {
    return {
      ok: false,
      problem: "unsupported-version",
      detail: `Export version ${String(version)} is not supported`,
    };
  }
  const reason = unstorableReason(data, "data", 1) ?? ruleViolation(data);
  if (reason !== undefined) {
    return { ok: false, problem: "unstorable", detail: reason };
  }
  return {
    ok: true,
    value: {
      format,
      version,
      exportedAt,
      ...(appRelease === undefined ? {} : { appRelease }),
      data,
    },
  };
}

/** `parseDataExport` over an export file's text. */
export function parseDataExportText(text: string): ParsedDataExport {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, problem: "not-json", detail: "The file is not JSON" };
  }
  return parseDataExport(value);
}
