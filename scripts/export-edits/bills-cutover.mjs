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
 * The new file goes beside the export, as `<name>.edited.json`, which git
 * ignores: this repository is public and the file is a user's data.
 *
 *   node scripts/export-edits/bills-cutover.mjs <export.json>
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const isRecord = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Whether `month` (`YYYY-MM`) had ended in every timezone by `at`. */
function hadEnded(month, at) {
  const [year, number] = month.split("-").map(Number);
  // 12:00 UTC on the next month's 1st, as `hasIsoMonthEndedEverywhere` has it.
  return at.getTime() >= Date.UTC(year, number, 1, 12);
}

/**
 * The edited export and what changed; the export passed in is untouched. It
 * refuses one whose ended months haven't closed: restored, they would close
 * without the Bills they counted, for good. `allowOpen` is for a month that
 * can't close.
 */
export function editBillsCutover(exported, { allowOpen = false } = {}) {
  if (
    !isRecord(exported) ||
    exported.format !== "personal-budget-export" ||
    exported.version !== 1 ||
    !isRecord(exported.data)
  ) {
    throw new Error("This isn't a personal-budget export file, version 1.");
  }
  const { reconciliationExpenses, ...data } = exported.data;
  const exportedAt = new Date(exported.exportedAt);
  const unclosed = Object.entries(
    isRecord(data.reconciliations) ? data.reconciliations : {},
  ).flatMap(([month, record]) =>
    isRecord(record) && !("closed" in record) && hadEnded(month, exportedAt)
      ? [month]
      : [],
  );
  if (unclosed.length > 0 && !allowOpen) {
    throw new Error(
      `${unclosed.join(", ")} had ended but not closed in this export. Open Reconcile at that month on the old release, then export again. If it can't close, add --allow-open: its Bills will be missing from its history.`,
    );
  }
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

/** Reads `input` and writes the edited copy beside it, as a new file. */
export function editFile(input, options) {
  const { dir, name } = path.parse(input);
  const output = path.join(dir, `${name}.edited.json`);
  const { edited, ...changes } = editBillsCutover(
    JSON.parse(readFileSync(input, "utf8")),
    options,
  );
  // "wx" refuses a file that exists, so an earlier copy is never overwritten.
  writeFileSync(output, JSON.stringify(edited), { flag: "wx" });
  return { ...changes, output };
}

function main(args) {
  const allowOpen = args.includes("--allow-open");
  const [input, ...rest] = args.filter((arg) => arg !== "--allow-open");
  if (input === undefined || rest.length > 0) {
    console.error(
      "Usage: node scripts/export-edits/bills-cutover.mjs <export.json> [--allow-open]",
    );
    process.exit(1);
  }
  try {
    const { clearedMonths, output, removedExpenses } = editFile(input, {
      allowOpen,
    });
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
