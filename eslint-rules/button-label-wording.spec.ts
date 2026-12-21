import "./rule-tester.ts";

import { RuleTester } from "@typescript-eslint/rule-tester";

import { buttonLabelWording } from "./button-label-wording.ts";

// A syntax-only rule that keys on the file's name: no type information, so
// any file path will do.
const ruleTester = new RuleTester({
  languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
});

const COPY = "src/components/ledgers/LedgerRow.copy.ts";
const SHARED_COPY = "src/components/ledgers/copy.ts";
const COMPONENT = "src/components/ledgers/LedgerRow.tsx";

ruleTester.run("button-label-wording", buttonLabelWording, {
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
    { code: "const el = <span>+{amount}</span>;", filename: COMPONENT },
    // A sign before an amount, chosen or written apart.
    {
      code: "const el = <span>{up ? '+' : '−'}{amount}</span>;",
      filename: COMPONENT,
    },
    { code: "const el = <span>{'+'}{amount}</span>;", filename: COMPONENT },
    {
      code: "export const ROW_COPY = { sign: (n: number) => (n > 0 ? '+' : '') } as const;",
      filename: COPY,
    },
    // Sentence case keeps a proper noun's capital, and a heading may be
    // Title Case.
    {
      code: "export const ROW_COPY = { googleButton: 'Continue with Google', title: 'Add Deposit' } as const;",
      filename: COPY,
    },
    // An acronym is not Title Case.
    {
      code: "export const ROW_COPY = { sortButton: 'Sort by ETA' } as const;",
      filename: COPY,
    },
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
      code: "export const ROW_COPY = { add: (n: string) => `+ ${n}` } as const;",
      filename: COPY,
      errors: [{ messageId: "plus" }],
    },
    {
      code: "export const ROW_COPY = { addButton: 'Add Deposit', saveCta: 'Save Changes' } as const;",
      filename: COPY,
      errors: [{ messageId: "sentenceCase" }, { messageId: "sentenceCase" }],
    },
    {
      code: "export const ROW_COPY = { addButton: (n: string) => `New ${n}` } as const;",
      filename: COPY,
      errors: [{ messageId: "newLabel" }],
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
      code: "const el = <button>{open ? 'Close' : '+'}</button>;",
      filename: COMPONENT,
      errors: [{ messageId: "plus" }],
    },
    {
      code: "const el = <button aria-label={'+'} />;",
      filename: COMPONENT,
      errors: [{ messageId: "plus" }],
    },
    {
      code: "const el = <button>+ {COPY.deposit}</button>;",
      filename: COMPONENT,
      errors: [{ messageId: "plus" }],
    },
    {
      code: "export const ROW_COPY = { addButton: (n: boolean) => (n ? '+' : 'Add') } as const;",
      filename: COPY,
      errors: [{ messageId: "plus" }],
    },
    {
      code: "export const ROW_COPY = { addCta: () => 'Add Goal' } as const;",
      filename: COPY,
      errors: [{ messageId: "sentenceCase" }],
    },
    // "New" is reported once, not also as Title Case.
    {
      code: "export const ROW_COPY = { addButton: 'New Goal' } as const;",
      filename: COPY,
      errors: [{ messageId: "newLabel" }],
    },
    {
      code: "const el = <button>{'+'}</button>;",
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
