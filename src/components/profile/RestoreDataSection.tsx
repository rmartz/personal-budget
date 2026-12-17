"use client";

import { type ChangeEvent, useRef, useState } from "react";

import { RESTORE_DATA_COPY } from "@/components/profile/RestoreDataSection.copy";
import {
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogPopup,
  AlertDialogPortal,
  AlertDialogRoot,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { MAX_DATA_EXPORT_BYTES } from "@/lib/data-export/format";
import { parseDataExportText } from "@/lib/data-export/parse";
import {
  DataRestoreError,
  type DataRestoreFailure,
} from "@/lib/data-export/restore-error";
import { dateTimeFormatter, parseIsoTimestamp } from "@/lib/dates";

export interface RestoreDataSectionProps {
  /** Starts downloading the current data, offered before it is replaced. */
  onExport: () => void;
  /**
   * Replaces all of the user's data with the export file's text; rejects with
   * a `DataRestoreError` saying why when it is refused.
   */
  onRestore: (fileText: string) => Promise<void>;
}

interface ChosenFile {
  text: string;
  exportedAt: string;
}

type RestoreState =
  | { kind: "idle" }
  | { kind: "restoring" }
  | { kind: "restored"; exportedAt: string }
  | { kind: "failed"; failure: DataRestoreFailure; detail?: string };

function formatExportedAt(exportedAt: string): string {
  return dateTimeFormatter.format(parseIsoTimestamp(exportedAt));
}

/**
 * Restores the user's data from an export file: the file is checked in the
 * browser first, then the user confirms replacing everything before it is
 * sent. The server checks the file again before writing.
 */
export function RestoreDataSection({
  onExport,
  onRestore,
}: RestoreDataSectionProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<ChosenFile | undefined>(undefined);
  const [state, setState] = useState<RestoreState>({ kind: "idle" });

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Clear the input so choosing the same file again fires a change.
    event.target.value = "";
    if (!file) {
      return;
    }
    if (file.size > MAX_DATA_EXPORT_BYTES) {
      setState({ kind: "failed", failure: "too-large" });
      return;
    }
    const text = await file.text();
    const parsed = parseDataExportText(text);
    if (!parsed.ok) {
      setState({
        kind: "failed",
        failure: parsed.problem,
        detail: parsed.detail,
      });
      return;
    }
    setState({ kind: "idle" });
    setChosen({ text, exportedAt: parsed.value.exportedAt });
  }

  async function handleConfirm(file: ChosenFile) {
    setChosen(undefined);
    setState({ kind: "restoring" });
    try {
      await onRestore(file.text);
      setState({ kind: "restored", exportedAt: file.exportedAt });
    } catch (error) {
      setState({
        kind: "failed",
        failure: error instanceof DataRestoreError ? error.failure : "failed",
      });
    }
  }

  return (
    <div className="flex flex-col gap-3 border-t pt-4">
      <p className="text-sm text-muted-foreground">
        {RESTORE_DATA_COPY.description}
      </p>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
        onChange={(event) => void handleFileChange(event)}
      />
      <div>
        <Button
          type="button"
          variant="outline"
          disabled={state.kind === "restoring"}
          onClick={() => fileInput.current?.click()}
        >
          {state.kind === "restoring"
            ? RESTORE_DATA_COPY.restoring
            : RESTORE_DATA_COPY.chooseFileButton}
        </Button>
      </div>
      {state.kind === "restored" && (
        <p role="status" className="text-sm text-muted-foreground">
          {RESTORE_DATA_COPY.restored(formatExportedAt(state.exportedAt))}
        </p>
      )}
      {state.kind === "failed" && (
        <div role="alert" className="flex flex-col gap-1 text-sm">
          <p className="text-destructive">
            {RESTORE_DATA_COPY.failure[state.failure]}
          </p>
          {state.detail !== undefined && (
            <p className="font-mono text-xs text-muted-foreground">
              {state.detail}
            </p>
          )}
        </div>
      )}
      <AlertDialogRoot
        open={chosen !== undefined}
        onOpenChange={(open) => {
          if (!open) setChosen(undefined);
        }}
      >
        <AlertDialogPortal>
          <AlertDialogBackdrop />
          <AlertDialogPopup>
            <AlertDialogTitle>
              {RESTORE_DATA_COPY.confirmTitle}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {chosen !== undefined &&
                RESTORE_DATA_COPY.confirmDescription(
                  formatExportedAt(chosen.exportedAt),
                )}
            </AlertDialogDescription>
            <AlertDialogDescription>
              {RESTORE_DATA_COPY.confirmExportHint}
            </AlertDialogDescription>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <AlertDialogClose>
                {RESTORE_DATA_COPY.cancelButton}
              </AlertDialogClose>
              <Button type="button" variant="outline" onClick={onExport}>
                {RESTORE_DATA_COPY.exportFirstButton}
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => {
                  if (chosen !== undefined) void handleConfirm(chosen);
                }}
              >
                {RESTORE_DATA_COPY.confirmButton}
              </Button>
            </div>
          </AlertDialogPopup>
        </AlertDialogPortal>
      </AlertDialogRoot>
    </div>
  );
}
