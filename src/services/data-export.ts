import { dataExportFilename } from "@/lib/data-export/format";
import { calendarDayOf } from "@/lib/dates";

/**
 * Downloads the signed-in user's data export from `/api/export` as a file
 * named for the user's local today. The user is derived server-side from the
 * session cookie.
 */
export async function downloadDataExport(): Promise<void> {
  const response = await fetch("/api/export", { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Export request failed: ${String(response.status)}`);
  }
  const url = URL.createObjectURL(await response.blob());
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = dataExportFilename(calendarDayOf(new Date()));
    document.body.append(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
}
