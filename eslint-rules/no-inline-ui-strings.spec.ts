import { noInlineUiStrings } from "./no-inline-ui-strings.ts";
import { ruleTester } from "./rule-tester.ts";

const filename = "react.tsx";
const inline = [{ messageId: "inline" as const }];

ruleTester.run("no-inline-ui-strings", noInlineUiStrings, {
  valid: [
    { code: "const a = <p>{COPY.title}</p>;", filename },
    { code: "const a = <p>{COPY.total({ count })}</p>;", filename },
    // Punctuation, digits and spacing carry no words to translate.
    { code: "const a = <p>{a} · {b}</p>;", filename },
    { code: 'const a = <p>{"—"}</p>;', filename },
    { code: "const a = <span>{`${a} ${b}`}</span>;", filename },
    // Only props a user reads or hears are checked.
    { code: 'const a = <div className="flex gap-2" id="row" />;', filename },
    { code: 'const a = <input type="text" />;', filename },
    { code: "const a = <input aria-label={COPY.label} />;", filename },
    { code: "const a = <p>{count + 1}</p>;", filename },
  ],
  invalid: [
    { code: "const a = <p>Save changes</p>;", filename, errors: inline },
    { code: 'const a = <p>{"Save"}</p>;', filename, errors: inline },
    { code: "const a = <p>{`${n} ledgers`}</p>;", filename, errors: inline },
    {
      code: 'const a = <p>{n === 1 ? "ledger" : "ledgers"}</p>;',
      filename,
      errors: [{ messageId: "inline" }, { messageId: "inline" }],
    },
    { code: 'const a = <p>{late && "Late"}</p>;', filename, errors: inline },
    { code: 'const a = <img alt="Logo" />;', filename, errors: inline },
    {
      code: 'const a = <button aria-label="Close" />;',
      filename,
      errors: inline,
    },
    {
      code: "const a = <button aria-label={`Edit ${name}`} />;",
      filename,
      errors: inline,
    },
    {
      code: 'const a = <input placeholder={"e.g. Rent"} />;',
      filename,
      errors: inline,
    },
    { code: 'const a = <p>{name ?? "Unnamed"}</p>;', filename, errors: inline },
    { code: 'const a = <p>{"Hello " + name}</p>;', filename, errors: inline },
    { code: 'const a = <p>{"Done" as string}</p>;', filename, errors: inline },
    { code: 'const a = <span title="Overdue" />;', filename, errors: inline },
    {
      code: "const a = <svg><title>Chart</title></svg>;",
      filename,
      errors: inline,
    },
    {
      code: 'const a = <Section description="Your money" />;',
      filename,
      errors: inline,
    },
  ],
});
