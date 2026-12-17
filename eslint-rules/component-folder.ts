import { existsSync } from "node:fs";
import path from "node:path";

import { createRule } from "./create-rule.ts";

interface ComponentFolderOptions {
  /**
   * Component files not yet moved into their own folder, as paths relative to
   * `root` with `/` separators. A listed file may stay where it is.
   */
  allowlist: readonly string[];
  /**
   * The directory `allowlist` paths are relative to: the repository root. Pass
   * an absolute path; a relative one resolves against ESLint's working
   * directory.
   */
  root: string;
}

/** The companions a component folder must hold besides the component. */
function missingCompanions(folder: string, name: string): string[] {
  const missing: string[] = [];
  if (!existsSync(path.join(folder, "index.ts"))) missing.push("index.ts");
  if (!existsSync(path.join(folder, `${name}.stories.tsx`)))
    missing.push(`${name}.stories.tsx`);
  if (
    !existsSync(path.join(folder, `${name}.spec.tsx`)) &&
    !existsSync(path.join(folder, `${name}-tests`))
  )
    missing.push(`${name}.spec.tsx (or ${name}-tests/)`);
  return missing;
}

/**
 * A component's code, copy, stories and specs scattered among a domain's other
 * files are hard to find and easy to leave behind when the component changes.
 * Each component lives in a folder of its own name (`Foo/Foo.tsx`) beside its
 * barrel, stories and spec. Any other `.tsx` in that folder (its `FooView`, a
 * container, a private sub-component) belongs to it and needs no folder of its
 * own. A flat component file is allowed only while it is on the allowlist,
 * which shrinks as components move.
 */
export const componentFolder = createRule<
  [Partial<ComponentFolderOptions>],
  "flat" | "missingCompanions" | "staleAllowlistEntry"
>({
  name: "component-folder",
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Require each component to live in a folder of its own name with its barrel, stories and spec.",
    },
    messages: {
      flat: "Move {{name}} into its own folder: {{target}}, with its index.ts, copy, stories and spec beside it.",
      missingCompanions:
        "The {{name}} component folder is missing {{missing}}.",
      staleAllowlistEntry:
        "{{name}} has moved into its folder: delete {{entry}} from eslint-rules/component-folder-allowlist.ts.",
    },
    defaultOptions: [{ allowlist: [], root: "." }],
    schema: [
      {
        type: "object",
        properties: {
          allowlist: { type: "array", items: { type: "string" } },
          root: { type: "string" },
        },
        additionalProperties: false,
      },
    ],
  },
  create(context, [options]) {
    const { allowlist = [], root = "." } = options;
    const rootDir = path.resolve(context.cwd, root);
    const listed = new Set(allowlist);
    const file = context.filename;
    const name = path.basename(file, ".tsx");
    const folder = path.dirname(file);
    const folderName = path.basename(folder);
    const relative = (target: string) =>
      path.relative(rootDir, target).split(path.sep).join("/");

    return {
      Program(node) {
        const loc = { column: 0, line: 1 };
        if (name === folderName) {
          const missing = missingCompanions(folder, name);
          if (missing.length > 0)
            context.report({
              node,
              loc,
              messageId: "missingCompanions",
              data: { name, missing: missing.join(", ") },
            });
          const entry = relative(
            path.join(path.dirname(folder), `${name}.tsx`),
          );
          if (listed.has(entry))
            context.report({
              node,
              loc,
              messageId: "staleAllowlistEntry",
              data: { name, entry },
            });
          return;
        }
        // Inside another component's folder: that component's own part.
        if (existsSync(path.join(folder, `${folderName}.tsx`))) return;
        if (listed.has(relative(file))) return;
        context.report({
          node,
          loc,
          messageId: "flat",
          data: {
            name,
            target: relative(path.join(folder, name, `${name}.tsx`)),
          },
        });
      },
    };
  },
});
