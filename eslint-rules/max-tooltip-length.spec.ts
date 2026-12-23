import { maxTooltipLength } from "./max-tooltip-length.ts";
import { ruleTester } from "./rule-tester.ts";

const filename = "react.tsx";
const options = [{ max: 20 }] as [{ max: number }];
const tooLong = [{ messageId: "tooLong" as const }];

/** A copy object, declared in the file so the type checker can follow it. */
const copy = `
const TIP_COPY = {
  short: "Short tip.",
  long: "This tip runs far past the limit.",
  shortFn: ({ amount }: { amount: string }) => \`Up to \${amount}.\`,
  longFn: ({ amount }: { amount: string }) => \`This tip has \${amount} and more words.\`,
  picked: { a: "Short.", b: "This one is far too long to show." },
  blockFn: (n: number) => {
    if (n > 1) return "Short.";
    return "This branch is far too long for it.";
  },
} as const;
declare function InfoTooltip(props: { label: string }): null;
declare const fromHook: string;
`;

ruleTester.run("max-tooltip-length", maxTooltipLength, {
  valid: [
    {
      code: `${copy}<InfoTooltip label={TIP_COPY.short} />;`,
      filename,
      options,
    },
    {
      code: `${copy}<InfoTooltip label={TIP_COPY.shortFn({ amount: "$1" })} />;`,
      filename,
      options,
    },
    {
      code: `${copy}<InfoTooltip label="A literal tip." />;`,
      filename,
      options,
    },
    // A value the rule can't trace is left alone.
    { code: `${copy}<InfoTooltip label={fromHook} />;`, filename, options },
    // Only InfoTooltip's label is measured.
    {
      code: `${copy}declare function Other(props: { label: string }): null; <Other label={TIP_COPY.long} />;`,
      filename,
      options,
    },
    // The default limit is 120 characters.
    { code: `${copy}<InfoTooltip label={TIP_COPY.long} />;`, filename },
  ],
  invalid: [
    {
      code: `${copy}<InfoTooltip label={TIP_COPY.long} />;`,
      filename,
      options,
      errors: tooLong,
    },
    {
      code: `${copy}<InfoTooltip label="A literal tip that runs on too long." />;`,
      filename,
      options,
      errors: tooLong,
    },
    {
      code: `${copy}<InfoTooltip label={TIP_COPY.longFn({ amount: "$1" })} />;`,
      filename,
      options,
      errors: tooLong,
    },
    {
      code: `${copy}declare const flag: boolean; <InfoTooltip label={flag ? TIP_COPY.short : TIP_COPY.long} />;`,
      filename,
      options,
      errors: tooLong,
    },
    {
      code: `${copy}declare const key: "a" | "b"; <InfoTooltip label={TIP_COPY.picked[key]} />;`,
      filename,
      options,
      errors: tooLong,
    },
    {
      code: `${copy}<InfoTooltip label={TIP_COPY.blockFn(2)} />;`,
      filename,
      options,
      errors: tooLong,
    },
    // Through a constant in the component body.
    {
      code: `${copy}const hint = fromHook || TIP_COPY.long; <InfoTooltip label={hint} />;`,
      filename,
      options,
      errors: tooLong,
    },
  ],
});
