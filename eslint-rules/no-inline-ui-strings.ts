import type { TSESTree } from "@typescript-eslint/utils";
import { AST_NODE_TYPES } from "@typescript-eslint/utils";

import { createRule } from "./create-rule.ts";

/**
 * Props whose text a user reads or a screen reader speaks: the HTML and ARIA
 * ones, and the names this codebase's components give their text props.
 */
const USER_FACING_PROPS = new Set([
  "alt",
  "aria-description",
  "aria-label",
  "aria-placeholder",
  "aria-roledescription",
  "aria-valuetext",
  "caption",
  "description",
  "emptyMessage",
  "heading",
  "hint",
  "label",
  "message",
  "placeholder",
  "subtitle",
  "text",
  "title",
]);

/** Text with a letter in it; punctuation, digits and spaces alone are fine. */
const hasWords = (text: string) => /\p{L}/u.test(text);

/**
 * The string literals an expression can render, through `?:`, `&&`, `??`,
 * `+` and type assertions.
 */
function renderedStrings(
  node: TSESTree.Node,
): (TSESTree.Literal | TSESTree.TemplateLiteral)[] {
  switch (node.type) {
    case AST_NODE_TYPES.Literal:
      return typeof node.value === "string" && hasWords(node.value)
        ? [node]
        : [];
    case AST_NODE_TYPES.TemplateLiteral:
      return node.quasis.some((quasi) => hasWords(quasi.value.cooked ?? ""))
        ? [node]
        : [];
    case AST_NODE_TYPES.ConditionalExpression:
      return [
        ...renderedStrings(node.consequent),
        ...renderedStrings(node.alternate),
      ];
    case AST_NODE_TYPES.LogicalExpression:
      return [...renderedStrings(node.left), ...renderedStrings(node.right)];
    case AST_NODE_TYPES.BinaryExpression:
      return node.operator === "+"
        ? [...renderedStrings(node.left), ...renderedStrings(node.right)]
        : [];
    case AST_NODE_TYPES.TSAsExpression:
    case AST_NODE_TYPES.TSSatisfiesExpression:
      return renderedStrings(node.expression);
    default:
      return [];
  }
}

/**
 * A string written into JSX can't be translated or reviewed with the rest of
 * the copy (#1139): it belongs in the component's copy file. Flags words in
 * JSX text, string literals rendered as children, and literals in
 * user-facing props.
 */
export const noInlineUiStrings = createRule({
  name: "no-inline-ui-strings",
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Disallow user-facing strings written inline in JSX; keep them in copy files.",
    },
    messages: {
      inline:
        "Move this user-facing text into the component's copy file (`{SCOPE}_COPY`), as a whole message.",
    },
    defaultOptions: [],
    schema: [],
  },
  create(context) {
    function report(nodes: TSESTree.Node[]) {
      for (const node of nodes) {
        context.report({ node, messageId: "inline" });
      }
    }

    return {
      JSXAttribute(node) {
        const name =
          node.name.type === AST_NODE_TYPES.JSXIdentifier
            ? node.name.name
            : undefined;
        if (name === undefined || !USER_FACING_PROPS.has(name)) return;
        if (node.value?.type === AST_NODE_TYPES.Literal) {
          report(renderedStrings(node.value));
        } else if (
          node.value?.type === AST_NODE_TYPES.JSXExpressionContainer &&
          node.value.expression.type !== AST_NODE_TYPES.JSXEmptyExpression
        ) {
          report(renderedStrings(node.value.expression));
        }
      },
      JSXExpressionContainer(node) {
        if (node.parent.type === AST_NODE_TYPES.JSXAttribute) return;
        if (node.expression.type === AST_NODE_TYPES.JSXEmptyExpression) return;
        report(renderedStrings(node.expression));
      },
      JSXText(node) {
        if (hasWords(node.value)) report([node]);
      },
    };
  },
});
