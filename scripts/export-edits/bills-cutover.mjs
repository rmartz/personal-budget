#!/usr/bin/env node
/**
 * Edits an export file for the Bills cutover (#1291): Bills are now Ledger
 * records, so the old monthly expenses and the amounts entered for them in
 * months still open are dropped. Closed months are left exactly as they are.
 *
 * It only reads one local file and writes another. It never connects to
 * Firebase or the app: restoring the new file is the owner's step ("Bills
 * cutover" in docs/database-schema.md).
 *
 *   node scripts/export-edits/bills-cutover.mjs <export.json> <new-file.json>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const isRecord = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The edited export and what changed; the export passed in is untouched. */
export function editBillsCutover(exported) {
  if (
    !isRecord(exported) ||
    exported.format !== "personal-budget-export" ||
    exported.version !== 1 ||
    !isRecord(exported.data)
  ) {
    throw new Error("This isn't a personal-budget export file, version 1.");
  }
  const { reconciliationExpenses, ...data } = exported.data;
  const clearedMonths = [];
  if (isRecord(data.reconciliations)) {
    data.reconciliations = Object.fromEntries(
      Object.entries(data.reconciliations).map(([month, record]) => {
        if (
          !isRecord(record) ||
          "closed" in record ||
          !("expenseAmounts" in record)
        ) {
          return [month, record];
        }
        const kept = { ...record };
        delete kept.expenseAmounts;
        clearedMonths.push(month);
        return [month, kept];
      }),
    );
  }
  return {
    clearedMonths,
    edited: { ...exported, data },
    removedExpenses: isRecord(reconciliationExpenses)
      ? Object.keys(reconciliationExpenses).length
      : 0,
  };
}

/** Reads `input` and writes the edited copy to `output`, a new file. */
export function editFile(input, output) {
  const { edited, ...changes } = editBillsCutover(
    JSON.parse(readFileSync(input, "utf8")),
  );
  // "wx" refuses a file that exists, so the backup can't be overwritten.
  writeFileSync(output, JSON.stringify(edited), { flag: "wx" });
  return changes;
}

function main([input, output, ...rest]) {
  if (input === undefined || output === undefined || rest.length > 0) {
    console.error(
      "Usage: node scripts/export-edits/bills-cutover.mjs <export.json> <new-file.json>",
    );
    process.exit(1);
  }
  try {
    const { clearedMonths, removedExpenses } = editFile(input, output);
    console.log(`Removed ${String(removedExpenses)} old monthly expenses.`);
    console.log(
      `Cleared their amounts from open months: ${clearedMonths.join(", ") || "none"}.`,
    );
    console.log(`Wrote ${output}. ${input} is unchanged.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

if (
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main(process.argv.slice(2));
}
