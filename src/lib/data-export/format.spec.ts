import { describe, expect, it } from "vitest";

import {
  type DataExport,
  isExportableAfterRestore,
} from "@/lib/data-export/format";

function makeExport(data: DataExport["data"]): DataExport {
  return {
    data,
    exportedAt: "2026-12-16T18:00:00.000Z",
    format: "personal-budget-export",
    version: 1,
  };
}

describe("isExportableAfterRestore", () => {
  it("accepts data that exports under the limit", () => {
    expect(isExportableAfterRestore(makeExport({ settings: { a: 1 } }))).toBe(
      true,
    );
  });

  // Indenting and escaping roughly doubles these short entries.
  it("refuses data whose indented, escaped export is over the limit", () => {
    const entries: Record<string, number> = {};
    for (let index = 0; index < 300_000; index++) {
      entries[`k${String(index)}`] = 1;
    }
    expect(isExportableAfterRestore(makeExport({ entries }))).toBe(false);
  });
});
