import { RuleTester } from "@typescript-eslint/rule-tester";
import { afterAll, describe, it } from "vitest";

import { noPlusLabel } from "./no-plus-label.ts";

RuleTester.afterAll = afterAll;
RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

// The rule needs no type information, only the file's name.
const ruleTester = new RuleTester({
  languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
});

const COPY = "src/components/ledgers/LedgerRow.copy.ts";
const SHARED_COPY = "src/components/ledgers/copy.ts";
const COMPONENT = "src/components/ledgers/LedgerRow.tsx";

ruleTester.run("no-plus-label", noPlusLabel, {
  valid: [
    {
      code: "export const ROW_COPY = { add: 'Add deposit' } as const;",
      filename: COPY,
    },
    // A signed amount is not a label.
    {
      code: "export const ROW_COPY = { change: '+$12', rate: '+5%' } as const;",
      filename: COPY,
    },
    // A "+" inside the text is fine.
    {
      code: "export const ROW_COPY = { sum: (a: string) => `${a} cash + invested` } as const;",
      filename: SHARED_COPY,
    },
    // Outside copy files and JSX, a string is not user-facing text.
    { code: "const op = '+ x';", filename: "src/lib/math.ts" },
    { code: "const op = '+ x';", filename: COMPONENT },
    { code: "const el = <span>{total} + {fee}</span>;", filename: COMPONENT },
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
      code: "export const ROW_COPY = { add: (n: string) => `+ Add ${n}` } as const;",
      filename: COPY,
      errors: [{ messageId: "plus" }],
    },
    {
      code: "const el = <button>+ Deposit</button>;",
      filename: COMPONENT,
      errors: [{ messageId: "plus" }],
    },
    {
      code: "const el = <button>{'+ Deposit'}</button>;",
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
