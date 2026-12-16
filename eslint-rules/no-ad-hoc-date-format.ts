import type { TSESTree } from "@typescript-eslint/utils";
import { AST_NODE_TYPES, ESLintUtils } from "@typescript-eslint/utils";
import ts from "typescript";

import { createRule } from "./create-rule.ts";

interface NoAdHocDateFormatOptions {
  /** Where the named formatters and parsers live, for the message. */
  datesModule: string;
}

const FORMAT_METHODS = new Set([
  "toDateString",
  "toGMTString",
  "toISOString",
  "toJSON",
  "toLocaleDateString",
  "toLocaleString",
  "toLocaleTimeString",
  "toString",
  "toTimeString",
  "toUTCString",
]);

const INTL_DATE_FORMATS = new Set(["DateTimeFormat", "RelativeTimeFormat"]);

const PART_GETTERS = new Set(
  [
    "Date",
    "Day",
    "FullYear",
    "Hours",
    "Milliseconds",
    "Minutes",
    "Month",
    "Seconds",
  ].flatMap((part) => [`get${part}`, `getUTC${part}`]),
);

/** Number methods that write a number out as a string. */
const NUMBER_TO_STRING = new Set(["toFixed", "toPrecision", "toString"]);

const ARITHMETIC = new Set(["%", "*", "+", "-", "/"]);

function memberName(node: TSESTree.Node): string | undefined {
  return node.type === AST_NODE_TYPES.MemberExpression &&
    node.property.type === AST_NODE_TYPES.Identifier
    ? node.property.name
    : undefined;
}

/** A union's members, or the type itself: `Date | undefined` → `Date`, `undefined`. */
function typeParts(type: ts.Type): readonly ts.Type[] {
  return type.isUnion() ? type.types : [type];
}

function isIdentifier(node: TSESTree.Node, name: string): boolean {
  return node.type === AST_NODE_TYPES.Identifier && node.name === name;
}

function isPartGetterCall(node: TSESTree.Node): boolean {
  if (node.type !== AST_NODE_TYPES.CallExpression) return false;
  const method = memberName(node.callee);
  return method !== undefined && PART_GETTERS.has(method);
}

/**
 * True when `node`'s value is written into a string: a template literal slot,
 * a `String()` argument, the receiver of a number's `.toString()`, `.toFixed()`
 * or `.toPrecision()`, or the right side of a `+=` onto a string.
 */
function isStringSlot(
  node: TSESTree.Node,
  isStringLike: (node: TSESTree.Node) => boolean,
): boolean {
  const { parent } = node;
  if (parent === undefined) return false;
  switch (parent.type) {
    case AST_NODE_TYPES.AssignmentExpression:
      return (
        parent.operator === "+=" &&
        parent.right === node &&
        isStringLike(parent.left)
      );
    case AST_NODE_TYPES.CallExpression:
      return (
        isIdentifier(parent.callee, "String") && parent.arguments[0] === node
      );
    case AST_NODE_TYPES.MemberExpression: {
      const method = memberName(parent);
      return (
        parent.object === node &&
        method !== undefined &&
        NUMBER_TO_STRING.has(method)
      );
    }
    case AST_NODE_TYPES.TemplateLiteral:
      return parent.parent.type !== AST_NODE_TYPES.TaggedTemplateExpression;
    default:
      return false;
  }
}

/**
 * Climbs the arithmetic around a date-part value (`d.getMonth() + 1`). Returns
 * `"string"` when a `+` joins it to a string (`d.getFullYear() + "-" + …`),
 * `undefined` when it stops being a date part (a comparison, or the difference
 * of two parts, which is a duration), and otherwise the outermost node.
 */
function climbArithmetic(
  node: TSESTree.Node,
  isStringLike: (node: TSESTree.Node) => boolean,
): TSESTree.Node | "string" | undefined {
  let current = node;
  while (current.parent?.type === AST_NODE_TYPES.BinaryExpression) {
    const binary = current.parent;
    if (!ARITHMETIC.has(binary.operator)) return undefined;
    if (
      binary.operator === "-" &&
      isPartGetterCall(binary.left) &&
      isPartGetterCall(binary.right)
    )
      return undefined;
    if (binary.operator === "+" && isStringLike(binary)) return "string";
    current = binary;
  }
  return current;
}

/**
 * Hand-rolled date formatting and parsing drifts: the same "YYYY-MM-DD" helper
 * gets rewritten per file, and UTC-vs-local mistakes hide in each copy. All
 * date formatting and parsing goes through named formatters and parsers in
 * one module (exempt from this rule), so flags elsewhere: `Date` string
 * methods (`toISOString`, `toLocaleDateString`, …), `Intl.DateTimeFormat`,
 * `Date.parse`, `new Date(someString)`, a `Date` coerced to a string, and
 * date parts (`getFullYear()`, …) written into a string, directly or through
 * one `const` (`const m = d.getMonth() + 1; \`${m}\``). Parts passed through
 * a helper (`pad(d.getMonth())`) or an array `.join()` are not followed.
 */
export const noAdHocDateFormat = createRule<
  [Partial<NoAdHocDateFormatOptions>],
  "coerce" | "format" | "intl" | "parse" | "parts"
>({
  name: "no-ad-hoc-date-format",
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Require date formatting and parsing to go through named formatters and parsers.",
    },
    messages: {
      coerce:
        "Turning a date into a string ad hoc. Use (or add) a named formatter in `{{datesModule}}`.",
      format:
        "`.{{method}}()` formats a date ad hoc. Use (or add) a named formatter in `{{datesModule}}`.",
      intl: "Create date formatters in `{{datesModule}}`, not ad hoc.",
      parse:
        "Parsing a date from a string ad hoc. Use (or add) a named parser in `{{datesModule}}`.",
      parts:
        "Building a date string from its parts by hand. Use (or add) a named formatter in `{{datesModule}}`.",
    },
    defaultOptions: [{ datesModule: "@/lib/dates" }],
    schema: [
      {
        type: "object",
        properties: { datesModule: { type: "string" } },
        additionalProperties: false,
      },
    ],
  },
  create(context, [options]) {
    const datesModule = options.datesModule ?? "@/lib/dates";
    const services = ESLintUtils.getParserServices(context);

    // Any union member counts, so `d?.toISOString()` on a `Date | undefined`
    // and `new Date(s ?? 0)` on a `string | number` are caught too.
    function isDate(node: TSESTree.Node): boolean {
      return typeParts(services.getTypeAtLocation(node)).some(
        (part) => part.getSymbol()?.name === "Date",
      );
    }

    function isStringLike(node: TSESTree.Node): boolean {
      return typeParts(services.getTypeAtLocation(node)).some(
        (part) => (part.flags & ts.TypeFlags.StringLike) !== 0,
      );
    }

    function feedsString(node: TSESTree.Node): boolean {
      const top = climbArithmetic(node, isStringLike);
      return (
        top === "string" ||
        (top !== undefined && isStringSlot(top, isStringLike))
      );
    }

    // A part written into a string directly, or through one `const`.
    function partFeedsString(node: TSESTree.Node): boolean {
      if (feedsString(node)) return true;
      const top = climbArithmetic(node, isStringLike);
      const declarator = typeof top === "object" ? top.parent : undefined;
      if (
        declarator?.type !== AST_NODE_TYPES.VariableDeclarator ||
        declarator.init !== top ||
        declarator.parent.kind !== "const"
      )
        return false;
      return context.sourceCode
        .getDeclaredVariables(declarator)
        .some((variable) =>
          variable.references.some(
            (reference) =>
              reference.isRead() && feedsString(reference.identifier),
          ),
        );
    }

    function reportCoercion(node: TSESTree.Node): void {
      context.report({ node, messageId: "coerce", data: { datesModule } });
    }

    function isIntlDateFormat(callee: TSESTree.Node): boolean {
      const name = memberName(callee);
      return (
        name !== undefined &&
        INTL_DATE_FORMATS.has(name) &&
        callee.type === AST_NODE_TYPES.MemberExpression &&
        isIdentifier(callee.object, "Intl")
      );
    }

    return {
      CallExpression(node) {
        const { callee } = node;
        const method = memberName(callee);
        if (isIntlDateFormat(callee)) {
          context.report({ node, messageId: "intl", data: { datesModule } });
          return;
        }
        if (
          method === undefined ||
          callee.type !== AST_NODE_TYPES.MemberExpression
        )
          return;
        if (method === "parse" && isIdentifier(callee.object, "Date")) {
          context.report({ node, messageId: "parse", data: { datesModule } });
        } else if (FORMAT_METHODS.has(method) && isDate(callee.object)) {
          context.report({
            node: callee.property,
            messageId: "format",
            data: { datesModule, method },
          });
        } else if (
          PART_GETTERS.has(method) &&
          isDate(callee.object) &&
          partFeedsString(node)
        ) {
          context.report({ node, messageId: "parts", data: { datesModule } });
        }
      },
      // `${d}`, `String(d)`, `d + ""` and `s += d` write out the date's
      // environment-dependent `toString()`.
      "TemplateLiteral > .expressions, CallExpression[callee.name='String'] > .arguments, AssignmentExpression[operator='+='] > .right"(
        node: TSESTree.Expression,
      ) {
        if (isStringSlot(node, isStringLike) && isDate(node))
          reportCoercion(node);
      },
      "BinaryExpression[operator='+']"(node: TSESTree.BinaryExpression) {
        if (!isStringLike(node)) return;
        for (const operand of [node.left, node.right]) {
          if (isDate(operand)) reportCoercion(operand);
        }
      },
      NewExpression(node) {
        const [first] = node.arguments;
        if (isIntlDateFormat(node.callee)) {
          context.report({ node, messageId: "intl", data: { datesModule } });
        } else if (
          isIdentifier(node.callee, "Date") &&
          node.arguments.length === 1 &&
          first !== undefined &&
          isStringLike(first)
        ) {
          context.report({ node, messageId: "parse", data: { datesModule } });
        }
      },
    };
  },
});
