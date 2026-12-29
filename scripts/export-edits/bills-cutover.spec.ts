import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { editBillsCutover, editFile } from "./bills-cutover.mjs";

const closedMonth = {
  closed: { closedAt: "2026-12-01T12:00:00.000Z", expenses: [{ id: "rent" }] },
  expenseAmounts: { electric: 110 },
};

function makeExport(data: Record<string, unknown> = {}) {
  return {
    appRelease: "abc123",
    data: {
      budgetLedgers: { home: { name: "Home" } },
      reconciliationExpenses: {
        electric: { name: "Electric", typicalAmount: 120 },
        rent: { name: "Rent", typicalAmount: 1800 },
      },
      reconciliations: {
        "2026-11": closedMonth,
        "2026-12": {
          accountBalances: { checking: 5000 },
          expenseAmounts: { electric: 115 },
        },
      },
      ...data,
    },
    exportedAt: "2026-12-30T10:00:00.000Z",
    format: "personal-budget-export",
    version: 1,
  };
}

describe("editBillsCutover", () => {
  it("drops the old expenses and open months' amounts, and nothing else", () => {
    const original = makeExport();
    expect(editBillsCutover(original).edited).toEqual({
      ...original,
      data: {
        budgetLedgers: original.data.budgetLedgers,
        reconciliations: {
          "2026-11": closedMonth,
          "2026-12": { accountBalances: { checking: 5000 } },
        },
      },
    });
  });

  it("says what it changed", () => {
    expect(editBillsCutover(makeExport())).toMatchObject({
      clearedMonths: ["2026-12"],
      removedExpenses: 2,
    });
  });

  it("changes nothing in a file it already edited", () => {
    const { edited } = editBillsCutover(makeExport());
    expect(editBillsCutover(edited)).toEqual({
      clearedMonths: [],
      edited,
      removedExpenses: 0,
    });
  });

  it("leaves a month it can't read as it is", () => {
    const reconciliations = { "2026-12": "unreadable" };
    expect(
      editBillsCutover(makeExport({ reconciliations })).edited.data[
        "reconciliations"
      ],
    ).toEqual(reconciliations);
  });

  it.each([
    ["another file", { data: {} }],
    ["another version", { ...makeExport(), version: 2 }],
    ["an export with no data", { ...makeExport(), data: undefined }],
    ["a list", []],
  ])("refuses %s", (_name, file) => {
    expect(() => editBillsCutover(file)).toThrow("isn't a personal-budget");
  });
});

describe("editBillsCutover, with a month that ended", () => {
  const exportedAt = (at: string) => ({ ...makeExport(), exportedAt: at });

  it("refuses the export while the month hasn't closed", () => {
    expect(() =>
      editBillsCutover(exportedAt("2027-01-01T12:00:00.000Z")),
    ).toThrow("2026-12 had ended but not closed");
  });

  it("accepts it until the month has ended everywhere", () => {
    expect(
      editBillsCutover(exportedAt("2027-01-01T11:59:59.000Z")).clearedMonths,
    ).toEqual(["2026-12"]);
  });

  it("accepts it when told that the month can't close", () => {
    expect(
      editBillsCutover(exportedAt("2027-01-03T10:00:00.000Z"), {
        allowOpen: true,
      }).clearedMonths,
    ).toEqual(["2026-12"]);
  });
});

describe("editFile", () => {
  let folder = "";

  beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), "bills-cutover-"));
    writeFileSync(
      path.join(folder, "export.json"),
      JSON.stringify(makeExport()),
    );
  });

  afterEach(() => {
    rmSync(folder, { recursive: true });
  });

  const read = (name: string): unknown =>
    JSON.parse(readFileSync(path.join(folder, name), "utf8"));

  it("writes the edited copy beside the export, left as it was", () => {
    const { output } = editFile(path.join(folder, "export.json"));
    expect(output).toBe(path.join(folder, "export.edited.json"));
    expect(read("export.edited.json")).toEqual(
      editBillsCutover(makeExport()).edited,
    );
    expect(read("export.json")).toEqual(makeExport());
  });

  it("never writes over a file that exists", () => {
    const input = path.join(folder, "export.json");
    editFile(input);
    expect(() => editFile(input)).toThrow("EEXIST");
  });

  // The repository is public, and these hold a user's data.
  it.each([
    "personal-budget-export-2026-12-16-1432.json",
    "export.edited.json",
    "scripts/export-edits/export.edited.json",
  ])("git ignores %s", (file) => {
    expect(
      execFileSync("git", ["check-ignore", "--no-index", file], {
        encoding: "utf8",
      }).trim(),
    ).toBe(file);
  });
});
