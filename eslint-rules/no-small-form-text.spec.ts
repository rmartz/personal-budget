import { noSmallFormText } from "./no-small-form-text.ts";
import { ruleTester } from "./rule-tester.ts";

const filename = "react.tsx";

ruleTester.run("no-small-form-text", noSmallFormText, {
  valid: [
    { code: '<input className="text-base md:text-sm" />', filename },
    { code: '<Input className="w-24" />', filename },
    { code: '<Select className="md:text-xs" />', filename },
    { code: '<input type="checkbox" className="text-sm" />', filename },
    { code: '<label className="text-sm" />', filename },
    { code: '<Textarea className="text-small-caps" />', filename },
    { code: "<Input />", filename },
  ],
  invalid: [
    {
      code: '<input className="h-8 text-sm" />',
      filename,
      errors: [{ messageId: "small", data: { size: "text-sm" } }],
      output: '<input className="h-8 text-base md:text-sm" />',
    },
    {
      code: "<Input className={'text-xs'} />",
      filename,
      errors: [{ messageId: "small", data: { size: "text-xs" } }],
      output: "<Input className={'text-base md:text-xs'} />",
    },
    {
      code: 'declare function cn(...c: unknown[]): string; const x = <textarea className={cn("flex text-sm", "w-full")} />;',
      filename,
      errors: [{ messageId: "small" }],
      output:
        'declare function cn(...c: unknown[]): string; const x = <textarea className={cn("flex text-base md:text-sm", "w-full")} />;',
    },
    {
      code: 'declare const on: boolean; const x = <Select className={on ? "text-sm" : "w-full"} />;',
      filename,
      errors: [{ messageId: "small" }],
      output:
        'declare const on: boolean; const x = <Select className={on ? "text-base md:text-sm" : "w-full"} />;',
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
      output: '<input type="text" className="text-base md:text-sm" />',
    },
  ],
});
