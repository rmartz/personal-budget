import { AST_NODE_TYPES, ESLintUtils } from "@typescript-eslint/utils";

import { makeMeasurer } from "./copy-length.ts";
import { createRule } from "./create-rule.ts";

/** The default cap on a tooltip's text, in characters (#1218). */
const DEFAULT_MAX = 120;

/**
 * A tooltip is optional depth: it says where a figure comes from in one short
 * line. A long one is a UX smell, a sign the page itself doesn't explain what
 * the user needs (docs/ux/guidelines.md, "Hover tooltips"). Flags an
 * `InfoTooltip` whose `label` can be longer than the limit, following the
 * label into its copy file. An interpolated value counts as 8 characters,
 * about a formatted amount. A label the rule can't trace (a value from a hook,
 * a prop or a property of a computed object) is left alone, and so is an
 * `InfoTooltip` imported under another name.
 */
export const maxTooltipLength = createRule<[{ max?: number }], "tooLong">({
  name: "max-tooltip-length",
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Cap an InfoTooltip's text at one short line (120 characters by default).",
    },
    messages: {
      tooLong:
        "This tooltip can run to {{length}} characters, over the {{max}} limit. Cut it to one short line that gives the source; put anything needed to act on the page itself.",
    },
    defaultOptions: [{}],
    schema: [
      {
        type: "object",
        properties: { max: { type: "integer", minimum: 1 } },
        additionalProperties: false,
      },
    ],
  },
  create(context, [{ max = DEFAULT_MAX }]) {
    const services = ESLintUtils.getParserServices(context);
    const measure = makeMeasurer(services.program.getTypeChecker());
    return {
      JSXOpeningElement(node) {
        if (
          node.name.type !== AST_NODE_TYPES.JSXIdentifier ||
          node.name.name !== "InfoTooltip"
        ) {
          return;
        }
        for (const attribute of node.attributes) {
          if (
            attribute.type !== AST_NODE_TYPES.JSXAttribute ||
            attribute.name.name !== "label" ||
            attribute.value === null
          ) {
            continue;
          }
          const expression =
            attribute.value.type === AST_NODE_TYPES.JSXExpressionContainer
              ? attribute.value.expression
              : attribute.value;
          if (expression.type === AST_NODE_TYPES.JSXEmptyExpression) continue;
          const found = measure(services.esTreeNodeToTSNodeMap.get(expression));
          const longest = found.length > 0 ? Math.max(...found) : 0;
          if (longest > max) {
            context.report({
              node: attribute,
              messageId: "tooLong",
              data: { length: String(longest), max: String(max) },
            });
          }
        }
      },
    };
  },
});
