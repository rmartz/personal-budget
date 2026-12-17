"use client";

import { useState } from "react";

import { DATA_BACKUP_COPY } from "@/components/profile/DataBackupCard.copy";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export interface DataBackupCardProps {
  /** Downloads the export; rejects when it could not be downloaded. */
  onExport: () => Promise<void>;
}

/** The profile page's card for downloading a snapshot of the user's data. */
export function DataBackupCard({ onExport }: DataBackupCardProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [exportFailed, setExportFailed] = useState(false);

  async function handleExport() {
    setIsExporting(true);
    setExportFailed(false);
    try {
      await onExport();
    } catch {
      setExportFailed(true);
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <Card className="flex flex-col gap-3 p-6">
      <h2 className="text-lg font-medium">{DATA_BACKUP_COPY.title}</h2>
      <p className="text-sm text-muted-foreground">
        {DATA_BACKUP_COPY.description}
      </p>
      <div>
        <Button
          type="button"
          variant="outline"
          disabled={isExporting}
          onClick={() => void handleExport()}
        >
          {isExporting
            ? DATA_BACKUP_COPY.exporting
            : DATA_BACKUP_COPY.exportButton}
        </Button>
      </div>
      {exportFailed && (
        <p role="alert" className="text-sm text-destructive">
          {DATA_BACKUP_COPY.exportError}
        </p>
      )}
    </Card>
  );
}
