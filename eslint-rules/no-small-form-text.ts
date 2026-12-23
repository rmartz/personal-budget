import type { TSESLint, TSESTree } from "@typescript-eslint/utils";
import { AST_NODE_TYPES } from "@typescript-eslint/utils";

import { createRule } from "./create-rule.ts";

// The text fields: the DOM elements and the components that render one.
const FORM_CONTROLS = new Set([
  "CurrencyInput",
  "Input",
  "Select",
  "Textarea",
  "input",
  "select",
  "textarea",
]);

// Inputs that take no typed text, so focusing one never zooms.
const NON_TEXT_TYPES = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "hidden",
  "radio",
  "range",
  "reset",
  "submit",
]);

// The one variant a small size may sit behind: a mouse or trackpad, never a
// touch screen, whatever its width (a phone held sideways is wider than `md`).
const SAFE_VARIANT = "pointer-fine";

// A font-size utility, with any `!`, and any `/line-height` modifier.
const SIZE_UTILITY = /^!?text-(xs|sm|\[[^\]]+\])(?:\/\S+)?!?$/;

// An arbitrary length: `[13px]`, `[0.8rem]`.
const ARBITRARY_LENGTH = /^\[(\d*\.?\d+)(px|r?em)\]$/;

// The plain form the auto-fix rewrites.
const PLAIN_SMALL = /^text-(xs|sm)$/;

/** Whether a class token sets text under 16px on a touch screen. */
function isSmallOnTouch(token: string): boolean {
  const variants = token.split(":");
  const utility = variants.pop() ?? "";
  const match = SIZE_UTILITY.exec(utility);
  if (!match) return false;
  if (variants.length === 1 && variants[0] === SAFE_VARIANT) return false;
  const size = match[1] ?? "";
  if (!size.startsWith("[")) return true;
  const length = ARBITRARY_LENGTH.exec(size);
  if (!length) return false;
  const value = Number(length[1]);
  return length[2] === "px" ? value < 16 : value < 1;
}

function findAttribute(
  node: TSESTree.JSXOpeningElement,
  name: string,
): TSESTree.JSXAttribute | undefined {
  return node.attributes.find(
    (attribute): attribute is TSESTree.JSXAttribute =>
      attribute.type === AST_NODE_TYPES.JSXAttribute &&
      attribute.name.type === AST_NODE_TYPES.JSXIdentifier &&
      attribute.name.name === name,
  );
}

/** An input's `type`, written as `type="x"` or `type={"x"}`. */
function literalType(node: TSESTree.JSXOpeningElement): string | undefined {
  const value = findAttribute(node, "type")?.value;
  const literal =
    value?.type === AST_NODE_TYPES.JSXExpressionContainer
      ? value.expression
      : value;
  return literal?.type === AST_NODE_TYPES.Literal &&
    typeof literal.value === "string"
    ? literal.value
    : undefined;
}

/** The class strings a className is built from, through `cn()`, `?:` and `&&`. */
function classStrings(
  node: TSESTree.Node | null,
): (TSESTree.Literal | TSESTree.TemplateElement)[] {
  if (!node) return [];
  switch (node.type) {
    case AST_NODE_TYPES.Literal:
      return typeof node.value === "string" ? [node] : [];
    case AST_NODE_TYPES.TemplateLiteral:
      return [...node.quasis, ...node.expressions.flatMap(classStrings)];
    case AST_NODE_TYPES.JSXExpressionContainer:
      return node.expression.type === AST_NODE_TYPES.JSXEmptyExpression
        ? []
        : classStrings(node.expression);
    case AST_NODE_TYPES.CallExpression:
      return node.arguments.flatMap(classStrings);
    case AST_NODE_TYPES.ArrayExpression:
      return node.elements.flatMap(classStrings);
    case AST_NODE_TYPES.ConditionalExpression:
      return [
        ...classStrings(node.consequent),
        ...classStrings(node.alternate),
      ];
    case AST_NODE_TYPES.LogicalExpression:
      return [...classStrings(node.left), ...classStrings(node.right)];
    default:
      return [];
  }
}

/**
 * iOS Safari zooms the page in whenever a text field under 16px takes focus,
 * and leaves it zoomed, so the user has to pinch back out. A form control's
 * text stays at 16px (`text-base`) on touch screens; a smaller size applies
 * only behind `pointer-fine:` (a mouse or trackpad). A width breakpoint won't
 * do, since a phone held sideways is wider than `md`. Turning zoom off in the
 * viewport instead would block accessibility zoom.
 *
 * The rule reads the class strings written on the element, through `cn()`,
 * `?:` and `&&`. It can't see a size inherited from a parent, a className held
 * in a variable or spread in, `clsx` object keys, or an inline `style`.
 */
export const noSmallFormText = createRule({
  name: "no-small-form-text",
  meta: {
    type: "problem",
    fixable: "code",
    docs: {
      description:
        "Disallow text under 16px on touch screens in a form control's className.",
    },
    messages: {
      small:
        "iOS zooms in when a field under 16px takes focus. Keep `{{token}}` off touch screens: `text-base pointer-fine:text-sm`.",
    },
    schema: [],
  },
  create(context) {
    /**
     * Rewrites `text-sm` to `text-base pointer-fine:text-sm` in the source
     * text. Only for a plain string with nothing escaped, whose small sizes
     * are all plain, and with no pointer-fine size already there.
     */
    function fixFor(
      part: TSESTree.Literal | TSESTree.TemplateElement,
      tokens: string[],
    ): TSESLint.ReportFixFunction | undefined {
      const raw = context.sourceCode.getText(part);
      if (
        part.type !== AST_NODE_TYPES.Literal ||
        /[\\&]/.test(raw) ||
        tokens.some((token) => token.startsWith(`${SAFE_VARIANT}:`)) ||
        !tokens.filter(isSmallOnTouch).every((token) => PLAIN_SMALL.test(token))
      )
        return undefined;
      const fixed = raw.replace(
        /(^.|\s)text-(xs|sm)(?=\s|.$)/g,
        `$1text-base ${SAFE_VARIANT}:text-$2`,
      );
      return (fixer) => fixer.replaceText(part, fixed);
    }

    return {
      JSXOpeningElement(node) {
        if (
          node.name.type !== AST_NODE_TYPES.JSXIdentifier ||
          !FORM_CONTROLS.has(node.name.name)
        )
          return;
        const type = literalType(node);
        if (type !== undefined && NON_TEXT_TYPES.has(type)) return;
        const className = findAttribute(node, "className");
        if (!className) return;
        for (const part of classStrings(className.value)) {
          const text =
            part.type === AST_NODE_TYPES.Literal
              ? typeof part.value === "string"
                ? part.value
                : ""
              : part.value.raw;
          const tokens = text.split(/\s+/).filter(Boolean);
          const small = tokens.find(isSmallOnTouch);
          if (small === undefined) continue;
          context.report({
            node: part,
            messageId: "small",
            data: { token: small },
            fix: fixFor(part, tokens),
          });
        }
      },
    };
  },
});
