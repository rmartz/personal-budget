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
  "toTimeString",
  "toUTCString",
]);

const INTL_DATE_FORMATS = new Set(["DateTimeFormat", "RelativeTimeFormat"]);

const PART_GETTERS = new Set(
  ["Date", "Day", "FullYear", "Hours", "Minutes", "Month", "Seconds"].flatMap(
    (part) => [`get${part}`, `getUTC${part}`],
  ),
);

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

/**
 * True when a date-part value lands in a string being built, through any
 * arithmetic around it: a template literal slot, a `String()` argument, a
 * `.toString()` receiver (`(d.getMonth() + 1).toString()`), or a `+` that
 * joins it to a string (`d.getFullYear() + "-" + …`).
 */
function feedsStringBuilding(
  node: TSESTree.Node,
  isStringLike: (node: TSESTree.Node) => boolean,
): boolean {
  let current = node;
  while (current.parent?.type === AST_NODE_TYPES.BinaryExpression) {
    current = current.parent;
    if (current.operator === "+" && isStringLike(current)) return true;
  }
  const { parent } = current;
  return (
    parent?.type === AST_NODE_TYPES.TemplateLiteral ||
    (parent?.type === AST_NODE_TYPES.CallExpression &&
      isIdentifier(parent.callee, "String") &&
      parent.arguments[0] === current) ||
    (parent?.type === AST_NODE_TYPES.MemberExpression &&
      parent.object === current &&
      memberName(parent) === "toString")
  );
}

/**
 * Hand-rolled date formatting and parsing drifts: the same "YYYY-MM-DD" helper
 * gets rewritten per file, and UTC-vs-local mistakes hide in each copy. All
 * date formatting and parsing goes through named formatters and parsers in
 * one module (exempt from this rule), so flags elsewhere: `Date` string
 * methods (`toISOString`, `toLocaleDateString`, …), `Intl.DateTimeFormat`,
 * `Date.parse`, `new Date(someString)`, and date parts (`getFullYear()`, …)
 * spliced into a string.
 */
export const noAdHocDateFormat = createRule<
  [Partial<NoAdHocDateFormatOptions>],
  "format" | "intl" | "parse" | "parts"
>({
  name: "no-ad-hoc-date-format",
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Require date formatting and parsing to go through named formatters and parsers.",
    },
    messages: {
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
          feedsStringBuilding(node, isStringLike) &&
          isDate(callee.object)
        ) {
          context.report({ node, messageId: "parts", data: { datesModule } });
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
