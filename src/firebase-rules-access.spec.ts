import { readFileSync } from "fs";
import { resolve } from "path";
import { describe, expect, it } from "vitest";

import { parseRules } from "../scripts/database-rules.mjs";

// Evaluates firebase/database.rules.json's `.read` and `.write` expressions as
// written, the way the Realtime Database applies them: walking down the path,
// binding each `$variable`, a grant at any level allows the access. The
// expressions this file uses (`auth`, `===`, `&&`, `!`,
// `root.child(…).exists()`) are also valid JavaScript, so they run as it.
// A rule using anything else (`newData`, `data`, `.validate`) is not modelled,
// and this spec doesn't compile the rules the way the database does.

interface Auth {
  uid: string;
}

type Tree = Record<string, unknown>;

interface Snapshot {
  child: (key: string) => Snapshot;
  exists: () => boolean;
}

function snapshot(value: unknown): Snapshot {
  return {
    child: (key) =>
      snapshot(
        typeof value === "object" && value !== null
          ? (value as Tree)[key]
          : undefined,
      ),
    exists: () => value !== undefined && value !== null,
  };
}

const rules = (
  parseRules(
    readFileSync(
      resolve(import.meta.dirname, "../firebase/database.rules.json"),
      "utf-8",
    ),
  ) as { rules: Tree }
).rules;

function evaluate(
  rule: unknown,
  auth: Auth | undefined,
  data: Tree,
  vars: Record<string, string>,
): boolean {
  if (typeof rule === "boolean") return rule;
  if (typeof rule !== "string") return false;
  const names = Object.keys(vars);
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- runs the repository's own rule text, as the database would
  const run = new Function("auth", "root", ...names, `return (${rule});`) as (
    ...args: unknown[]
  ) => unknown;
  return (
    run(auth ?? null, snapshot(data), ...names.map((name) => vars[name])) ===
    true
  );
}

function allows(
  kind: ".read" | ".write",
  path: string,
  auth: Auth | undefined,
  data: Tree,
): boolean {
  let node: unknown = rules;
  const vars: Record<string, string> = {};
  for (const key of ["", ...path.split("/")]) {
    if (key !== "") {
      const children = node as Tree;
      const variable = Object.keys(children).find((k) => k.startsWith("$"));
      if (Object.hasOwn(children, key)) {
        node = children[key];
      } else if (variable) {
        vars[variable] = key;
        node = children[variable];
      } else {
        return false;
      }
    }
    if (typeof node !== "object" || node === null) return false;
    if (evaluate((node as Tree)[kind], auth, data, vars)) return true;
  }
  return false;
}

const USER_A = { uid: "user-a" };
const USER_B = { uid: "user-b" };
const DELETING_A: Tree = {
  accountDeletions: { "user-a": { startedAt: "2026-12-24T12:00:00.000Z" } },
};

describe("database rules — a user's own data", () => {
  it("lets the owner write their data", () => {
    expect(allows(".write", "users/user-a/budgetLedgers/l1", USER_A, {})).toBe(
      true,
    );
  });

  it("refuses another user's write", () => {
    expect(allows(".write", "users/user-a/budgetLedgers/l1", USER_B, {})).toBe(
      false,
    );
  });

  it("refuses a signed-out write", () => {
    expect(
      allows(".write", "users/user-a/budgetLedgers/l1", undefined, {}),
    ).toBe(false);
  });
});

describe("database rules — account deletion", () => {
  it("refuses the owner's writes once their deletion has begun", () => {
    expect(
      allows(".write", "users/user-a/budgetLedgers/l1", USER_A, DELETING_A),
    ).toBe(false);
  });

  it("refuses a write to the user's whole tree once deletion has begun", () => {
    expect(allows(".write", "users/user-a", USER_A, DELETING_A)).toBe(false);
  });

  it("leaves other users' writes alone", () => {
    expect(
      allows(".write", "users/user-b/budgetLedgers/l1", USER_B, DELETING_A),
    ).toBe(true);
  });

  it("refuses a write to a nested rule's path once deletion has begun", () => {
    expect(
      allows(
        ".write",
        "users/user-a/reconciliations/2026-01",
        USER_A,
        DELETING_A,
      ),
    ).toBe(false);
  });

  it("still lets the owner read their data while deletion is under way", () => {
    expect(allows(".read", "users/user-a", USER_A, DELETING_A)).toBe(true);
  });

  it("lets no client read the deletions", () => {
    expect(allows(".read", "accountDeletions/user-a", USER_A, DELETING_A)).toBe(
      false,
    );
  });

  it("lets no client write a deletion, even their own", () => {
    expect(allows(".write", "accountDeletions/user-a", USER_A, {})).toBe(false);
  });

  it("lets no client remove their own deletion to write again", () => {
    expect(allows(".write", "accountDeletions", USER_A, DELETING_A)).toBe(
      false,
    );
  });
});
