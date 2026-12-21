import type { TSESTree } from "@typescript-eslint/utils";
import { AST_NODE_TYPES } from "@typescript-eslint/utils";

import { createRule } from "./create-rule.ts";

// A "+" before a word ("+ Deposit", "+New goal"). A signed amount ("+$12",
// "+5%") starts with a digit or symbol and is left alone.
const PLUS_WORD = /^\s*\+\s*\p{L}/u;
// A whole label that is only "+".
const PLUS_ONLY = /^\s*\+\s*$/;
// "New goal" on a button: the app says "Add goal".
const NEW_WORD = /^\s*New\s+\p{L}/u;
// The copy keys that hold a button's label.
const BUTTON_KEY = /Button$|^action[A-Z]/;

/**
 * Whether a string is written into JSX: directly in braces or an attribute,
 * or as a branch of a conditional or logical expression there.
 */
function isJsxValue(node: TSESTree.Node): boolean {
  let child: TSESTree.Node = node;
  let parent = node.parent;
  while (
    (parent?.type === AST_NODE_TYPES.ConditionalExpression &&
      parent.test !== child) ||
    parent?.type === AST_NODE_TYPES.LogicalExpression
  ) {
    child = parent;
    parent = parent.parent;
  }
  return (
    parent?.type === AST_NODE_TYPES.JSXExpressionContainer ||
    parent?.type === AST_NODE_TYPES.JSXAttribute
  );
}

/** Whether JSX text starts its element, so it is the start of a label. */
function startsElement(node: TSESTree.JSXText): boolean {
  const { parent } = node;
  if (
    parent.type !== AST_NODE_TYPES.JSXElement &&
    parent.type !== AST_NODE_TYPES.JSXFragment
  )
    return true;
  const first = parent.children.find(
    (child) => child.type !== AST_NODE_TYPES.JSXText || child.value.trim(),
  );
  return first === node;
}

function buttonKey(node: TSESTree.Node): string | undefined {
  const { parent } = node;
  if (
    parent?.type !== AST_NODE_TYPES.Property ||
    parent.value !== node ||
    parent.key.type !== AST_NODE_TYPES.Identifier
  )
    return undefined;
  return BUTTON_KEY.test(parent.key.name) ? parent.key.name : undefined;
}

/**
 * Buttons say what they do in words: "Add deposit", never "+ Deposit", a
 * bare "+", or "New goal". A "+" is a symbol a screen reader reads as
 * "plus", and the app had "+ Deposit", "New goal" and "Add expense" side by
 * side. This flags user-facing text that starts with "+" and a word, or is
 * only "+": every string in a copy file, and JSX text or a string written
 * straight into JSX in a component. In a copy file it also flags a button
 * label (a key ending in `Button`, or starting with `action`) that starts
 * with "New".
 */
export const addLabelsInWords = createRule({
  name: "add-labels-in-words",
  meta: {
    type: "suggestion",
    docs: {
      description:
        'Require action labels in words: "Add deposit", not "+ Deposit", "+" or "New deposit".',
    },
    messages: {
      newLabel: 'Label a button that adds something "Add …", not "New …".',
      plus: 'Label actions in words: write "Add deposit", not "+ Deposit" or "+".',
    },
    schema: [],
  },
  create(context) {
    const isCopyFile = /(?:^|[/\\.])copy\.ts$/.test(context.filename);
    // `+${amount}` is a signed amount: only a whole string can be a bare "+".
    const checkString = (
      node: TSESTree.Node,
      text: string,
      isWhole: boolean,
    ): void => {
      if (PLUS_WORD.test(text) || (isWhole && PLUS_ONLY.test(text))) {
        context.report({ node, messageId: "plus" });
      } else if (
        isCopyFile &&
        NEW_WORD.test(text) &&
        buttonKey(node) !== undefined
      ) {
        context.report({ node, messageId: "newLabel" });
      }
    };
    return {
      JSXText(node) {
        if (!startsElement(node)) return;
        if (PLUS_WORD.test(node.value) || PLUS_ONLY.test(node.value))
          context.report({ node, messageId: "plus" });
      },
      Literal(node) {
        if (typeof node.value !== "string") return;
        if (isCopyFile || isJsxValue(node)) checkString(node, node.value, true);
      },
      TemplateLiteral(node) {
        const first = node.quasis[0];
        if (first === undefined || (!isCopyFile && !isJsxValue(node))) return;
        checkString(node, first.value.raw, node.expressions.length === 0);
      },
    };
  },
});
