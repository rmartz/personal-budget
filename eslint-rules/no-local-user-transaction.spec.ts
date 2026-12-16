import { noLocalUserTransaction } from "./no-local-user-transaction.ts";
import { ruleTester } from "./rule-tester.ts";

const header =
  "declare function ref(db: unknown, path: string): unknown;\n" +
  "declare function runTransaction(r: unknown, f: (c: unknown) => unknown, o?: { applyLocally?: boolean }): void;\n" +
  "declare const db: unknown;\n" +
  "declare const uid: string;\n";

ruleTester.run("no-local-user-transaction", noLocalUserTransaction, {
  valid: [
    `${header}runTransaction(ref(db, \`users/\${uid}\`), (c) => c, { applyLocally: false });`,
    // Narrower paths are not the user's whole data.
    `${header}runTransaction(ref(db, \`users/\${uid}/budgetLedgerSavingsGoals\`), (c) => c);`,
    `${header}runTransaction(ref(db, "users"), (c) => c);`,
  ],
  invalid: [
    {
      code: `${header}runTransaction(ref(db, \`users/\${uid}\`), (c) => c);`,
      errors: [{ messageId: "applyLocally" }],
    },
    {
      code: `${header}runTransaction(ref(db, \`users/\${uid}\`), (c) => c, { applyLocally: true });`,
      errors: [{ messageId: "applyLocally" }],
    },
  ],
});
