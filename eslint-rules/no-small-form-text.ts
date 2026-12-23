import type { TSESTree } from "@typescript-eslint/utils";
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

// An unprefixed small size: `text-sm`, not `md:text-sm`.
const SMALL_TEXT = /(^|\s)text-(xs|sm)(?=\s|$)/g;

function stringAttribute(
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

/** The class strings a className value is built from, through `cn()` and `?:`. */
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
 * text stays at 16px (`text-base`) on phones; a smaller size applies only from
 * a breakpoint up (`text-base md:text-sm`). Turning zoom off in the viewport
 * instead would block accessibility zoom.
 */
export const noSmallFormText = createRule({
  name: "no-small-form-text",
  meta: {
    type: "problem",
    fixable: "code",
    docs: {
      description:
        "Disallow text under 16px on phones in a form control's className.",
    },
    messages: {
      small:
        "iOS zooms in when a field under 16px takes focus. Keep the field at 16px on phones and shrink it from a breakpoint: `text-base md:{{size}}`.",
    },
    schema: [],
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (
          node.name.type !== AST_NODE_TYPES.JSXIdentifier ||
          !FORM_CONTROLS.has(node.name.name)
        )
          return;
        const type = stringAttribute(node, "type")?.value;
        if (
          type?.type === AST_NODE_TYPES.Literal &&
          typeof type.value === "string" &&
          NON_TEXT_TYPES.has(type.value)
        )
          return;
        const className = stringAttribute(node, "className");
        if (!className) return;
        for (const part of classStrings(className.value)) {
          const text =
            part.type === AST_NODE_TYPES.Literal
              ? typeof part.value === "string"
                ? part.value
                : ""
              : part.value.raw;
          const match = [...text.matchAll(SMALL_TEXT)][0];
          if (!match) continue;
          context.report({
            node: part,
            messageId: "small",
            data: { size: `text-${match[2] ?? "sm"}` },
            fix:
              part.type === AST_NODE_TYPES.Literal
                ? (fixer) => {
                    const raw = context.sourceCode.getText(part);
                    const quote = raw.slice(0, 1);
                    const fixed = text.replace(
                      SMALL_TEXT,
                      "$1text-base md:text-$2",
                    );
                    return fixer.replaceText(part, `${quote}${fixed}${quote}`);
                  }
                : undefined,
          });
        }
      },
    };
  },
});
