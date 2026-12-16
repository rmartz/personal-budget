import { noAdHocDateFormat } from "./no-ad-hoc-date-format.ts";
import { ruleTester } from "./rule-tester.ts";

const declare = "declare const d: Date; declare const s: string;";

ruleTester.run("no-ad-hoc-date-format", noAdHocDateFormat, {
  valid: [
    `${declare} const y = d.getFullYear() * 12 + d.getMonth();`,
    `${declare} const later = new Date(d.getTime() + 1000);`,
    `${declare} const first = new Date(d.getFullYear(), d.getMonth(), 1);`,
    "const now = new Date();",
    "const n = 1234; n.toLocaleString();",
    "const fmt = new Intl.NumberFormat('en-US');",
    "declare const o: { toISOString(): string }; o.toISOString();",
    // Arithmetic on parts that never becomes a string.
    `${declare} const months = d.getFullYear() + d.getMonth();`,
    `${declare} const n = (d.getMonth() + 1).toFixed(0);`,
    // `.toString()` on something other than a date part.
    `${declare} const t = d.getTime().toString();`,
  ],
  invalid: [
    {
      // An optional receiver: the type is `Date | undefined`.
      code: "declare const d: Date | undefined; d?.toLocaleDateString();",
      errors: [{ messageId: "format" }],
    },
    {
      // A union argument that may be a string.
      code: "declare const s: string | number; new Date(s);",
      errors: [{ messageId: "parse" }],
    },
    {
      code: `${declare} d.toISOString().slice(0, 10);`,
      errors: [
        {
          messageId: "format",
          data: { datesModule: "@/lib/dates", method: "toISOString" },
        },
      ],
    },
    {
      code: `${declare} d.toLocaleDateString("en-US");`,
      errors: [
        {
          messageId: "format",
          data: { datesModule: "@/lib/dates", method: "toLocaleDateString" },
        },
      ],
    },
    {
      code: `${declare} d.toLocaleString();`,
      errors: [
        {
          messageId: "format",
          data: { datesModule: "@/lib/dates", method: "toLocaleString" },
        },
      ],
    },
    {
      code: "const fmt = new Intl.DateTimeFormat('en-US', { month: 'short' });",
      errors: [{ messageId: "intl" }],
    },
    {
      code: `${declare} new Date(s);`,
      errors: [{ messageId: "parse" }],
    },
    {
      code: `${declare} new Date(\`\${s}T00:00:00\`);`,
      errors: [{ messageId: "parse" }],
    },
    {
      code: `${declare} Date.parse(s);`,
      errors: [{ messageId: "parse" }],
    },
    {
      code: `${declare} const m = String(d.getMonth() + 1).padStart(2, "0");`,
      errors: [{ messageId: "parts" }],
    },
    {
      code: `${declare} const key = \`\${d.getUTCFullYear()}-\${d.getUTCMonth()}\`;`,
      errors: [{ messageId: "parts" }, { messageId: "parts" }],
    },
    {
      // Parts joined to a string with `+`.
      code: `${declare} const key = d.getFullYear() + "-" + (d.getMonth() + 1);`,
      errors: [{ messageId: "parts" }, { messageId: "parts" }],
    },
    {
      code: `${declare} const m = d.getMonth().toString();`,
      errors: [{ messageId: "parts" }],
    },
    {
      // `.toString()` after arithmetic.
      code: `${declare} const m = (d.getMonth() + 1).toString().padStart(2, "0");`,
      errors: [{ messageId: "parts" }],
    },
  ],
});
