import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

// With no daily job (#844), reads are what keep Bill payments written
// (#1291): every API GET runs the backstop first, or is listed here as one
// that reads no Ledger data. A new GET fails this test until it is one or the
// other.
const READS_NO_LEDGER_DATA: Record<string, string> = {
  "src/app/api/account-balances/route.ts": "Accounts' balances only",
  "src/app/api/credit-cards/route.ts": "credit cards only",
  "src/app/api/export/route.ts":
    "a copy of what is stored; payments are written by the next read",
  "src/app/api/reconciliation-accounts/route.ts": "Reconcile's accounts only",
  "src/app/api/reconciliation-expenses/route.ts": "Reconcile's Bills only",
};
// MCP tools aren't GETs: `defineTool`, which every tool goes through, runs
// the backstop first.

// Calling one of these runs `writeDueBillsBeforeRead` first.
const BACKSTOPS = [
  "writeDueBillsBeforeRead",
  "closeEndedMonths",
  // Both close ended months first (`deriveMonth`, `readExpenseHistory`).
  "readReconciliationMonth",
  "readExpenseHistory",
];

const root = join(import.meta.dirname, "../../..");

function routeFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return routeFiles(path);
    return entry.name === "route.ts" ? [relative(root, path)] : [];
  });
}

const getRoutes = routeFiles(join(root, "src/app/api")).filter((path) =>
  /export (const|async function) GET\b/.test(
    readFileSync(join(root, path), "utf8"),
  ),
);

describe("Bill payments' read backstop (#1291)", () => {
  it.each(getRoutes)("%s writes due Bill payments before it reads", (path) => {
    // The GET handler alone: from its export to the next one.
    const source = readFileSync(join(root, path), "utf8");
    const start = source.search(/export (const|async function) GET\b/);
    const rest = source.slice(start + 1);
    const next = rest.search(/\nexport /);
    const handler = next === -1 ? rest : rest.slice(0, next);
    const covered = BACKSTOPS.some((name) => handler.includes(`${name}(`));
    expect(covered || path in READS_NO_LEDGER_DATA).toBe(true);
  });

  it("lists only GET routes that exist", () => {
    for (const path of Object.keys(READS_NO_LEDGER_DATA)) {
      expect(getRoutes).toContain(path);
    }
  });
});
