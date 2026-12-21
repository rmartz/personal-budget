import "./rule-tester.ts";

import { RuleTester } from "@typescript-eslint/rule-tester";

import { addLabelsInWords } from "./add-labels-in-words.ts";

// A syntax-only rule that keys on the file's name: no type information, so
// any file path will do.
const ruleTester = new RuleTester({
  languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
});

const COPY = "src/components/ledgers/LedgerRow.copy.ts";
const SHARED_COPY = "src/components/ledgers/copy.ts";
const COMPONENT = "src/components/ledgers/LedgerRow.tsx";

ruleTester.run("add-labels-in-words", addLabelsInWords, {
  valid: [
    {
      code: "export const ROW_COPY = { addButton: 'Add deposit' } as const;",
      filename: COPY,
    },
    // A signed amount is not a label.
    {
      code: "export const ROW_COPY = { change: '+$12', rate: '+5%', signed: (a: string) => `+${a}` } as const;",
      filename: COPY,
    },
    // A "+" inside the text is fine.
    {
      code: "export const ROW_COPY = { sum: (a: string) => `${a} cash + invested` } as const;",
      filename: SHARED_COPY,
    },
    // "New" is only a problem on a button: a dialog title is a heading.
    {
      code: "export const ROW_COPY = { title: 'New Goal', newEta: 'New ETA' } as const;",
      filename: COPY,
    },
    // Outside copy files and JSX, a string is not user-facing text.
    { code: "const op = '+ x';", filename: "src/lib/math.ts" },
    { code: "const op = '+';", filename: COMPONENT },
    {
      code: "const el = <span>{open ? 'x' : 'y'}</span>;",
      filename: COMPONENT,
    },
    // JSX text after an expression continues it; it doesn't start a label.
    { code: "const el = <span>{total} + {fee}</span>;", filename: COMPONENT },
    { code: "const el = <span>{cash} + invested</span>;", filename: COMPONENT },
    { code: "const el = <span>+$12</span>;", filename: COMPONENT },
  ],
  invalid: [
    {
      code: "export const ROW_COPY = { add: '+ Deposit' } as const;",
      filename: COPY,
      errors: [{ messageId: "plus" }],
    },
    {
      code: "export const ROW_COPY = { add: '+New goal' } as const;",
      filename: SHARED_COPY,
      errors: [{ messageId: "plus" }],
    },
    {
      code: "export const ROW_COPY = { headerAddButton: '+' } as const;",
      filename: COPY,
      errors: [{ messageId: "plus" }],
    },
    {
      code: "export const ROW_COPY = { add: (n: string) => `+ Add ${n}` } as const;",
      filename: COPY,
      errors: [{ messageId: "plus" }],
    },
    {
      code: "export const ROW_COPY = { newGoalButton: 'New goal' } as const;",
      filename: COPY,
      errors: [{ messageId: "newLabel" }],
    },
    {
      code: "export const ROW_COPY = { actionNewExpense: 'New expense' } as const;",
      filename: SHARED_COPY,
      errors: [{ messageId: "newLabel" }],
    },
    {
      code: "const el = <button>+ Deposit</button>;",
      filename: COMPONENT,
      errors: [{ messageId: "plus" }],
    },
    {
      code: "const el = <button>+</button>;",
      filename: COMPONENT,
      errors: [{ messageId: "plus" }],
    },
    {
      code: "const el = <button>{'+ Deposit'}</button>;",
      filename: COMPONENT,
      errors: [{ messageId: "plus" }],
    },
    {
      code: "const el = <button>{open ? 'Close' : '+ Deposit'}</button>;",
      filename: COMPONENT,
      errors: [{ messageId: "plus" }],
    },
    {
      code: "const el = <button>{label ?? '+ Goal'}</button>;",
      filename: COMPONENT,
      errors: [{ messageId: "plus" }],
    },
    {
      code: 'const el = <button aria-label="+ Add account" />;',
      filename: COMPONENT,
      errors: [{ messageId: "plus" }],
    },
  ],
});
