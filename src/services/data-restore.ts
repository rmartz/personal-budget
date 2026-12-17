import type { DataExportProblem } from "@/lib/data-export/parse";
import { DataRestoreError } from "@/lib/data-export/restore-error";

interface RestoreErrorBody {
  problem?: DataExportProblem;
}

/**
 * Sends an export file's text to `/api/restore`, which replaces all of the
 * signed-in user's data with it. The user is derived server-side from the
 * session cookie. Rejects with a `DataRestoreError` saying why.
 */
export async function restoreDataExport(fileText: string): Promise<void> {
  const response = await fetch("/api/restore", {
    body: fileText,
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });
  if (response.ok) {
    return;
  }
  if (response.status === 413) {
    throw new DataRestoreError("too-large");
  }
  throw new DataRestoreError((await errorBody(response)).problem ?? "failed");
}

async function errorBody(response: Response): Promise<RestoreErrorBody> {
  try {
    return (await response.json()) as RestoreErrorBody;
  } catch {
    return {};
  }
}
