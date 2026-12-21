import type { TSESTree } from "@typescript-eslint/utils";
import { AST_NODE_TYPES } from "@typescript-eslint/utils";

import { createRule } from "./create-rule.ts";

// A "+" before a word ("+ Deposit", "+New goal"). A signed amount ("+$12",
// "+5%") starts with a digit or symbol and is left alone.
const PLUS_WORD = /^\s*\+\s*\p{L}/u;
// A whole label that is only "+".
const PLUS_ONLY = /^\s*\+\s*$/;
// "+ " and then a value (`+ ${noun}`). With no space, `+${amount}` is a
// signed amount.
const PLUS_GAP = /^\s*\+\s+$/;
// "New goal", or `New ${noun}`, on a button: the app says "Add goal".
const NEW_WORD = /^\s*New\s+(?:\p{L}|$)/u;
// A capitalized word after the first: Title Case.
const LATER_CAPITAL = /\s(\p{Lu}\p{Ll}+)/gu;
// Names that keep their capital in a sentence-case label.
const PROPER_NOUNS = new Set(["Google"]);
// The copy keys that hold a button's label.
const BUTTON_KEY = /Button$|Cta$|^action[A-Z]/;

/**
 * Climbs from a string out of the conditional and logical expressions that
 * choose it, and with `throughArrows` out of arrow functions that return it,
 * to the node that holds the choice.
 */
function climbBranches(
  node: TSESTree.Node,
  throughArrows: boolean,
): { child: TSESTree.Node; parent: TSESTree.Node | undefined } {
  let child = node;
  let parent = node.parent;
  while (
    (parent?.type === AST_NODE_TYPES.ConditionalExpression &&
      parent.test !== child) ||
    parent?.type === AST_NODE_TYPES.LogicalExpression ||
    (throughArrows &&
      parent?.type === AST_NODE_TYPES.ArrowFunctionExpression &&
      parent.body === child)
  ) {
    child = parent;
    parent = parent.parent;
  }
  return { child, parent };
}

/**
 * Whether a string is written into JSX: directly in braces or an attribute,
 * or as a branch of a conditional or logical expression there.
 */
function isJsxValue(node: TSESTree.Node): boolean {
  const { parent } = climbBranches(node, false);
  return (
    parent?.type === AST_NODE_TYPES.JSXExpressionContainer ||
    parent?.type === AST_NODE_TYPES.JSXAttribute
  );
}

/** The children of a JSX element or fragment that aren't blank text. */
function nonBlankChildren(
  parent: TSESTree.JSXElement | TSESTree.JSXFragment,
): TSESTree.JSXChild[] {
  return parent.children.filter(
    (child) => child.type !== AST_NODE_TYPES.JSXText || child.value.trim(),
  );
}

/**
 * Whether a string is a whole label on its own, possibly chosen in a
 * conditional: a copy key's value, an attribute's, or an element's only
 * child. A "+" beside other children, or returned by a function that isn't
 * a button's label, is a sign before an amount (`{up ? "+" : "−"}{n}`,
 * `sign: (n) => (n > 0 ? "+" : "")`).
 */
function standsAlone(node: TSESTree.Literal): boolean {
  // A button's label function returns a label, never a sign.
  if (isButtonLabel(node)) return true;
  const { child, parent } = climbBranches(node, false);
  if (parent?.type === AST_NODE_TYPES.Property) return parent.value === child;
  if (parent?.type === AST_NODE_TYPES.JSXAttribute) return true;
  if (parent?.type !== AST_NODE_TYPES.JSXExpressionContainer) return false;
  const holder = parent.parent;
  return (
    holder.type === AST_NODE_TYPES.JSXAttribute ||
    ((holder.type === AST_NODE_TYPES.JSXElement ||
      holder.type === AST_NODE_TYPES.JSXFragment) &&
      nonBlankChildren(holder).length === 1)
  );
}

/** JSX text's place among its element's children that aren't blank text. */
function jsxTextPlace(node: TSESTree.JSXText): {
  isFirst: boolean;
  isOnly: boolean;
} {
  const { parent } = node;
  if (
    parent.type !== AST_NODE_TYPES.JSXElement &&
    parent.type !== AST_NODE_TYPES.JSXFragment
  )
    return { isFirst: true, isOnly: true };
  const children = nonBlankChildren(parent);
  return { isFirst: children[0] === node, isOnly: children.length === 1 };
}

/**
 * Whether a copy string is a button's label: the value of a `…Button`,
 * `…Cta` or `action…` key, directly or as what a label function returns.
 */
function isButtonLabel(node: TSESTree.Node): boolean {
  const { child, parent } = climbBranches(node, true);
  return (
    parent?.type === AST_NODE_TYPES.Property &&
    parent.value === child &&
    parent.key.type === AST_NODE_TYPES.Identifier &&
    BUTTON_KEY.test(parent.key.name)
  );
}

function hasTitleCase(text: string): boolean {
  return [...text.matchAll(LATER_CAPITAL)].some(
    ([, word]) => word !== undefined && !PROPER_NOUNS.has(word),
  );
}

/**
 * Buttons say what they do in words, in sentence case: "Add deposit", never
 * "+ Deposit", a bare "+", "New goal" or "Add Deposit". A "+" is a symbol a
 * screen reader reads as "plus", and the app had "+ Deposit", "New goal",
 * "Add Deposit" and "Add expense" side by side.
 *
 * It flags user-facing text that starts with "+" and a word, or is only "+":
 * every string in a copy file, and JSX text or a string written straight
 * into JSX in a component. In a copy file it also flags a button label (a
 * key ending in `Button` or `Cta`, or starting with `action`) that starts
 * with "New" or capitalizes a later word other than a proper noun.
 *
 * Out of its reach: a label that reaches JSX through a variable or a call,
 * a "+" that isn't the first thing in its element, a quoted or computed
 * copy key, and the text after a template's first value. `+ ${count} more`
 * and `+ {count} more` (with a space) are flagged; write a count as
 * `+${count} more`.
 */
export const buttonLabelWording = createRule({
  name: "button-label-wording",
  meta: {
    type: "suggestion",
    docs: {
      description:
        'Require action labels in words and sentence case: "Add deposit", not "+ Deposit", "+", "New deposit" or "Add Deposit".',
    },
    messages: {
      newLabel: 'Label a button that adds something "Add …", not "New …".',
      plus: 'Label actions in words: write "Add deposit", not "+ Deposit" or "+".',
      sentenceCase:
        'Write button labels in sentence case: "Add deposit", not "Add Deposit". Add a proper noun to PROPER_NOUNS in this rule.',
    },
    schema: [],
  },
  create(context) {
    const isCopyFile = /(?:^|[/\\.])copy\.ts$/.test(context.filename);
    /**
     * Checks a string, or a template's leading text. `isWhole` is false when
     * a value follows the text, as in `+${amount}`, which is a signed amount.
     */
    const checkString = (
      node: TSESTree.Node,
      text: string,
      isWhole: boolean,
    ): void => {
      if (
        PLUS_WORD.test(text) ||
        (isWhole ? PLUS_ONLY.test(text) : PLUS_GAP.test(text))
      ) {
        context.report({ node, messageId: "plus" });
      } else if (isCopyFile && isButtonLabel(node)) {
        if (NEW_WORD.test(text))
          context.report({ node, messageId: "newLabel" });
        else if (hasTitleCase(text))
          context.report({ node, messageId: "sentenceCase" });
      }
    };
    return {
      JSXText(node) {
        const { isFirst, isOnly } = jsxTextPlace(node);
        if (!isFirst) return;
        // As in a template, "+ " before a value is a label, "+" alone a sign.
        if (
          PLUS_WORD.test(node.value) ||
          (isOnly ? PLUS_ONLY : PLUS_GAP).test(node.value)
        )
          context.report({ node, messageId: "plus" });
      },
      Literal(node) {
        if (typeof node.value !== "string") return;
        if (isCopyFile || isJsxValue(node))
          checkString(node, node.value, standsAlone(node));
      },
      TemplateLiteral(node) {
        const first = node.quasis[0];
        if (first === undefined || (!isCopyFile && !isJsxValue(node))) return;
        checkString(node, first.value.raw, node.expressions.length === 0);
      },
    };
  },
});
