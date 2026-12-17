import type { DataExportProblem } from "@/lib/data-export/parse";

/** Why a restore was refused or failed. */
export type DataRestoreFailure = DataExportProblem | "failed" | "too-large";

export class DataRestoreError extends Error {
  constructor(readonly failure: DataRestoreFailure) {
    super(`Restore failed: ${failure}`);
    this.name = "DataRestoreError";
  }
}
