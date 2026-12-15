import { noImmediateReturn } from "./no-immediate-return.ts";
import { ruleTester } from "./rule-tester.ts";

ruleTester.run("no-immediate-return", noImmediateReturn, {
  valid: [
    "function f() { return 1 + 2; }",
    "function f() { const x = 1; console.log(x); return x; }",
    "function f() { const x: number = 1; return x; }",
    "function f() { const x = 1; return x + 1; }",
    "function f() { const x = 1, y = 2; return x; }",
    "function f() { const x = () => x; return x; }",
    "function f() { const { a } = { a: 1 }; return a; }",
  ],
  invalid: [
    {
      code: "function f() { const total = 1 + 2; return total; }",
      errors: [{ messageId: "immediate", data: { name: "total" } }],
      output: "function f() { return 1 + 2; }",
    },
    {
      code: "function f(n: number) { switch (n) { case 1: { let x = n * 2; return x; } } return 0; }",
      errors: [{ messageId: "immediate" }],
      output:
        "function f(n: number) { switch (n) { case 1: { return n * 2; } } return 0; }",
    },
    {
      code: "const f = () => {\n  const x = { a: 1 };\n  return x;\n};",
      errors: [{ messageId: "immediate" }],
      output: "const f = () => {\n  return { a: 1 };\n};",
    },
    {
      // A comment outside the expression would be lost: reported, not fixed.
      code: "function f() {\n  // the sum\n  const x = 1 + 2;\n  // done\n  return x;\n}",
      errors: [{ messageId: "immediate" }],
      output: null,
    },
  ],
});
