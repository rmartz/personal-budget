import { noSmallFormText } from "./no-small-form-text.ts";
import { ruleTester } from "./rule-tester.ts";

const filename = "react.tsx";

ruleTester.run("no-small-form-text", noSmallFormText, {
  valid: [
    { code: '<input className="text-base pointer-fine:text-sm" />', filename },
    { code: '<Input className="w-24" />', filename },
    { code: '<Select className="pointer-fine:text-xs" />', filename },
    { code: '<Input className="md:pointer-fine:text-sm" />', filename },
    { code: '<Input className="text-lg" />', filename },
    { code: '<Input className="text-[18px]" />', filename },
    { code: '<Input className="text-[1.25rem]" />', filename },
    { code: '<Input className="text-[#333]" />', filename },
    { code: '<input type="checkbox" className="text-sm" />', filename },
    { code: '<Input type={"checkbox"} className="text-sm" />', filename },
    { code: '<label className="text-sm" />', filename },
    { code: '<Textarea className="text-small-caps" />', filename },
    { code: "<Input />", filename },
  ],
  invalid: [
    {
      code: '<input className="h-8 text-sm" />',
      filename,
      errors: [{ messageId: "small", data: { token: "text-sm" } }],
      output: '<input className="h-8 text-base pointer-fine:text-sm" />',
    },
    {
      code: "<Input className={'text-xs'} />",
      filename,
      errors: [{ messageId: "small", data: { token: "text-xs" } }],
      output: "<Input className={'text-base pointer-fine:text-xs'} />",
    },
    {
      code: 'declare function cn(...c: unknown[]): string; const x = <textarea className={cn("flex text-sm", "w-full")} />;',
      filename,
      errors: [{ messageId: "small" }],
      output:
        'declare function cn(...c: unknown[]): string; const x = <textarea className={cn("flex text-base pointer-fine:text-sm", "w-full")} />;',
    },
    {
      code: 'declare const on: boolean; const x = <Select className={on ? "text-sm" : "w-full"} />;',
      filename,
      errors: [{ messageId: "small" }],
      output:
        'declare const on: boolean; const x = <Select className={on ? "text-base pointer-fine:text-sm" : "w-full"} />;',
    },
    {
      code: 'declare const on: boolean; const x = <Input className={on && "text-sm"} />;',
      filename,
      errors: [{ messageId: "small" }],
      output:
        'declare const on: boolean; const x = <Input className={on && "text-base pointer-fine:text-sm"} />;',
    },
    {
      code: 'declare function cn(...c: unknown[]): string; const x = <Input className={cn(["w-full", "text-xs"])} />;',
      filename,
      errors: [{ messageId: "small" }],
      output:
        'declare function cn(...c: unknown[]): string; const x = <Input className={cn(["w-full", "text-base pointer-fine:text-xs"])} />;',
    },
    {
      code: "declare const w: string; const x = <CurrencyInput className={`text-sm ${w}`} />;",
      filename,
      errors: [{ messageId: "small" }],
      output: null,
    },
    {
      code: '<input type="text" className="text-sm" />',
      filename,
      errors: [{ messageId: "small" }],
      output:
        '<input type="text" className="text-base pointer-fine:text-sm" />',
    },
    {
      // A width breakpoint still covers a phone held sideways.
      code: '<Input className="text-base md:text-sm" />',
      filename,
      errors: [{ messageId: "small", data: { token: "md:text-sm" } }],
      output: null,
    },
    {
      code: '<Input className="max-md:text-sm" />',
      filename,
      errors: [{ messageId: "small", data: { token: "max-md:text-sm" } }],
      output: null,
    },
    {
      code: '<Input className="text-sm!" />',
      filename,
      errors: [{ messageId: "small", data: { token: "text-sm!" } }],
      output: null,
    },
    {
      code: '<Input className="text-sm/6" />',
      filename,
      errors: [{ messageId: "small", data: { token: "text-sm/6" } }],
      output: null,
    },
    {
      code: '<Input className="text-[13px]" />',
      filename,
      errors: [{ messageId: "small", data: { token: "text-[13px]" } }],
      output: null,
    },
    {
      code: '<Input className="text-[0.875rem]" />',
      filename,
      errors: [{ messageId: "small", data: { token: "text-[0.875rem]" } }],
      output: null,
    },
    {
      // An escaped quote: reported, but not rewritten.
      code: "<Input className={'it\\'s text-sm'} />",
      filename,
      errors: [{ messageId: "small" }],
      output: null,
    },
    {
      // A pointer-fine size already there would conflict: no fix.
      code: '<Input className="text-sm pointer-fine:text-xs" />',
      filename,
      errors: [{ messageId: "small" }],
      output: null,
    },
  ],
});
