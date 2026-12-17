import { describe, expect, it } from "vitest";

import { parseDataExport, parseDataExportText } from "@/lib/data-export/parse";

function makeExport(overrides: Record<string, unknown> = {}) {
  return {
    format: "personal-budget-export",
    version: 1,
    exportedAt: "2026-12-16T18:00:00.000Z",
    data: { budgetLedgers: { "ledger-1": { name: "Groceries" } } },
    ...overrides,
  };
}

function problemOf(value: unknown) {
  const parsed = parseDataExport(value);
  return parsed.ok ? undefined : parsed.problem;
}

describe("parseDataExport", () => {
  it("accepts a well-formed export", () => {
    expect(parseDataExport(makeExport()).ok).toBe(true);
  });

  it("keeps data exactly as given, including fields no schema reads", () => {
    const data = { anything: { nested: [1, "two", { three: true }], n: null } };
    const parsed = parseDataExport(makeExport({ data }));
    expect(parsed.ok && parsed.value.data).toEqual(data);
  });

  it("accepts an empty export", () => {
    expect(parseDataExport(makeExport({ data: {} })).ok).toBe(true);
  });

  it("keeps the app release when present", () => {
    const parsed = parseDataExport(makeExport({ appRelease: "abc123" }));
    expect(parsed.ok && parsed.value.appRelease).toBe("abc123");
  });

  it("refuses another file format", () => {
    expect(problemOf(makeExport({ format: "something-else" }))).toBe(
      "not-an-export",
    );
  });

  it("refuses a file without data", () => {
    expect(problemOf(makeExport({ data: undefined }))).toBe("not-an-export");
  });

  it("refuses data that is an array, not a tree", () => {
    expect(problemOf(makeExport({ data: [1, 2] }))).toBe("not-an-export");
  });

  it("refuses an exportedAt that is not a timestamp", () => {
    expect(problemOf(makeExport({ exportedAt: "yesterday" }))).toBe(
      "not-an-export",
    );
  });

  it("refuses an unsupported version", () => {
    expect(problemOf(makeExport({ version: 2 }))).toBe("unsupported-version");
  });

  it.each(["a.b", "a#b", "a$b", "a[b", "a]b", "a/b", "", "a\u0001b"])(
    "refuses a key the database can't store: %j",
    (key) => {
      expect(problemOf(makeExport({ data: { ledgers: { [key]: 1 } } }))).toBe(
        "unstorable",
      );
    },
  );

  it("refuses a key over 768 bytes", () => {
    expect(problemOf(makeExport({ data: { ["k".repeat(769)]: 1 } }))).toBe(
      "unstorable",
    );
  });

  it("refuses nesting deeper than the database allows", () => {
    let deep: unknown = 1;
    for (let level = 0; level < 31; level++) {
      deep = { level: deep };
    }
    expect(problemOf(makeExport({ data: { deep } }))).toBe("unstorable");
  });

  it("names where an unstorable key is", () => {
    const parsed = parseDataExport(
      makeExport({ data: { ledgers: { "bad.key": 1 } } }),
    );
    expect(parsed.ok ? "" : parsed.detail).toContain("data/ledgers");
  });
});

describe("parseDataExportText", () => {
  it("refuses text that is not JSON", () => {
    const parsed = parseDataExportText("not json");
    expect(parsed.ok ? undefined : parsed.problem).toBe("not-json");
  });

  it("parses an export's text", () => {
    expect(parseDataExportText(JSON.stringify(makeExport())).ok).toBe(true);
  });
});
