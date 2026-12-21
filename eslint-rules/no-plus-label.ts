import type { TSESTree } from "@typescript-eslint/utils";
import { AST_NODE_TYPES } from "@typescript-eslint/utils";

import { createRule } from "./create-rule.ts";

// A "+" before a word ("+ Deposit", "+New goal"). A signed amount ("+$12",
// "+5%") starts with a digit or symbol and is left alone.
const PLUS_LABEL = /^\s*\+\s*\p{L}/u;

function isJsxValue(node: TSESTree.Node): boolean {
  const { parent } = node;
  return (
    parent?.type === AST_NODE_TYPES.JSXExpressionContainer ||
    parent?.type === AST_NODE_TYPES.JSXAttribute
  );
}

/**
 * Buttons and links say what they do in words: "Add deposit", never
 * "+ Deposit". A "+" prefix is a symbol a screen reader reads as "plus", and
 * the app had both forms side by side. This flags user-facing text that starts
 * with "+" and a word: every string in a copy file, and JSX text or a string
 * written straight into JSX in a component.
 */
export const noPlusLabel = createRule({
  name: "no-plus-label",
  meta: {
    type: "suggestion",
    docs: {
      description: 'Disallow user-facing labels that start with "+".',
    },
    messages: {
      plus: 'Label actions in words: write "Add deposit", not "+ Deposit".',
    },
    schema: [],
  },
  create(context) {
    const isCopyFile = /(?:^|[/\\.])copy\.ts$/.test(context.filename);
    const check = (node: TSESTree.Node, text: string): void => {
      if (PLUS_LABEL.test(text)) context.report({ node, messageId: "plus" });
    };
    return {
      JSXText(node) {
        check(node, node.value);
      },
      Literal(node) {
        if (typeof node.value !== "string") return;
        if (isCopyFile || isJsxValue(node)) check(node, node.value);
      },
      TemplateLiteral(node) {
        const first = node.quasis[0];
        if (first === undefined) return;
        if (isCopyFile || isJsxValue(node)) check(node, first.value.raw);
      },
    };
  },
});
