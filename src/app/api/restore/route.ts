import { NextResponse } from "next/server";

import { MAX_DATA_EXPORT_BYTES } from "@/lib/data-export/format";
import { parseDataExportText } from "@/lib/data-export/parse";
import { restoreUserData } from "@/server/data/user-restore";
import { withIdentity } from "@/server/http/with-identity";

/**
 * `POST /api/restore` — replaces the caller's whole data tree with an export
 * file's `data`, sent as the JSON request body. Requiring a JSON content
 * type keeps a cross-site form from posting here; the session cookie is
 * also `SameSite=strict`. The body must declare its length, so an oversized
 * one is refused before it is read.
 */
export const POST = withIdentity(async (uid, request) => {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.startsWith("application/json")) {
    return NextResponse.json(
      { error: "Send the export as application/json" },
      { status: 415 },
    );
  }
  const declaredLength = request.headers.get("content-length");
  if (declaredLength === null) {
    return NextResponse.json(
      { error: "Send the export with a Content-Length" },
      { status: 411 },
    );
  }
  if (Number(declaredLength) > MAX_DATA_EXPORT_BYTES) {
    return tooLarge();
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > MAX_DATA_EXPORT_BYTES) {
    return tooLarge();
  }
  const parsed = parseDataExportText(text);
  if (!parsed.ok) {
    return NextResponse.json(
      {
        error: "The file can't be restored",
        problem: parsed.problem,
        ...(parsed.problem === "unstorable"
          ? { unstorable: parsed.unstorable }
          : {}),
      },
      { status: 400 },
    );
  }
  await restoreUserData(uid, parsed.value.data);
  return NextResponse.json({ exportedAt: parsed.value.exportedAt });
});

function tooLarge(): Response {
  return NextResponse.json(
    { error: "The file is too large to restore" },
    { status: 413 },
  );
}
