import { dataExportFilename } from "@/lib/data-export/format";
import { calendarDayOf } from "@/lib/dates";
import { exportUserData } from "@/server/data/user-export";
import { withIdentity } from "@/server/http/with-identity";

/**
 * `GET /api/export` — the caller's whole data tree as a JSON file download.
 * Never cached: the body is one user's private data.
 */
export const GET = withIdentity(async (uid) => {
  const now = new Date();
  const exported = await exportUserData(uid, now);
  return new Response(JSON.stringify(exported, null, 2), {
    headers: {
      "Cache-Control": "no-store",
      "Content-Disposition": `attachment; filename="${dataExportFilename(calendarDayOf(now))}"`,
      "Content-Type": "application/json; charset=utf-8",
    },
  });
});
