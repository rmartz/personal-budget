import { AST_NODE_TYPES, ESLintUtils } from "@typescript-eslint/utils";
import ts from "typescript";

import { createRule } from "./create-rule.ts";

/** The default cap on a tooltip's text, in characters (#1218). */
const DEFAULT_MAX = 120;

/** What an interpolated value the rule can't follow counts as: about a formatted amount. */
const PLACEHOLDER_LENGTH = 8;

/** How many references the rule follows before it gives up on a value. */
const MAX_DEPTH = 8;

type FunctionLike =
  | ts.ArrowFunction
  | ts.FunctionDeclaration
  | ts.FunctionExpression
  | ts.MethodDeclaration;

function isFunctionLike(node: ts.Node): node is FunctionLike {
  return (
    ts.isArrowFunction(node) ||
    ts.isFunctionDeclaration(node) ||
    ts.isFunctionExpression(node) ||
    ts.isMethodDeclaration(node)
  );
}

/** Strips `( … )`, `as …` and `satisfies …` from an expression. */
function unwrap(node: ts.Node): ts.Node {
  let current = node;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

/** The expressions a function can return, not counting nested functions'. */
function returnedExpressions(fn: FunctionLike): ts.Expression[] {
  const body = fn.body;
  if (body === undefined) return [];
  if (!ts.isBlock(body)) return [body];
  const found: ts.Expression[] = [];
  const visit = (node: ts.Node): void => {
    if (isFunctionLike(node)) return;
    if (ts.isReturnStatement(node) && node.expression !== undefined) {
      found.push(node.expression);
      return;
    }
    ts.forEachChild(node, visit);
  };
  ts.forEachChild(body, visit);
  return found;
}

/**
 * Measures a tooltip's text through the copy it comes from. It follows
 * string literals, template literals, `?:`, `??`, `||`, `&&` and `+`, and
 * references to copy values and copy functions (through imports, object
 * properties and constants), using the type checker to find each declaration.
 */
function makeMeasurer(checker: ts.TypeChecker) {
  /** The declarations a reference points at, unwrapped. */
  const referenced = (node: ts.Node, depth: number): ts.Node[] => {
    if (depth > MAX_DEPTH) return [];
    if (ts.isElementAccessExpression(node)) {
      // `COPY.hint[kind]`: any of the object's properties.
      return referenced(unwrap(node.expression), depth + 1).flatMap((value) =>
        ts.isObjectLiteralExpression(value)
          ? value.properties.flatMap((property) =>
              ts.isPropertyAssignment(property)
                ? [unwrap(property.initializer)]
                : isFunctionLike(property)
                  ? [property]
                  : [],
            )
          : [],
      );
    }
    if (!ts.isIdentifier(node) && !ts.isPropertyAccessExpression(node)) {
      return [node];
    }
    let symbol = checker.getSymbolAtLocation(
      ts.isPropertyAccessExpression(node) ? node.name : node,
    );
    if (symbol === undefined) return [];
    if (symbol.flags & ts.SymbolFlags.Alias) {
      symbol = checker.getAliasedSymbol(symbol);
    }
    return (symbol.declarations ?? []).flatMap((declaration) => {
      if (isFunctionLike(declaration)) return [declaration];
      if (
        (ts.isPropertyAssignment(declaration) ||
          ts.isVariableDeclaration(declaration)) &&
        declaration.initializer !== undefined
      ) {
        const value = unwrap(declaration.initializer);
        return ts.isIdentifier(value) || ts.isPropertyAccessExpression(value)
          ? referenced(value, depth + 1)
          : [value];
      }
      if (ts.isShorthandPropertyAssignment(declaration)) {
        const value = checker.getShorthandAssignmentValueSymbol(declaration);
        const valueDeclaration = value?.valueDeclaration;
        return valueDeclaration !== undefined &&
          ts.isVariableDeclaration(valueDeclaration) &&
          valueDeclaration.initializer !== undefined
          ? [unwrap(valueDeclaration.initializer)]
          : [];
      }
      return [];
    });
  };

  /** Every length the expression's text can have; empty when unknown. */
  const lengths = (node: ts.Node, depth: number): number[] => {
    if (depth > MAX_DEPTH) return [];
    const value = unwrap(node);
    if (
      ts.isStringLiteral(value) ||
      ts.isNoSubstitutionTemplateLiteral(value)
    ) {
      return [value.text.length];
    }
    if (ts.isTemplateExpression(value)) {
      let total = value.head.text.length;
      for (const span of value.templateSpans) {
        const inner = lengths(span.expression, depth + 1);
        total +=
          (inner.length > 0 ? Math.max(...inner) : PLACEHOLDER_LENGTH) +
          span.literal.text.length;
      }
      return [total];
    }
    if (ts.isConditionalExpression(value)) {
      return [
        ...lengths(value.whenTrue, depth + 1),
        ...lengths(value.whenFalse, depth + 1),
      ];
    }
    if (ts.isBinaryExpression(value)) {
      const operator = value.operatorToken.kind;
      if (operator === ts.SyntaxKind.AmpersandAmpersandToken) {
        return lengths(value.right, depth + 1);
      }
      if (
        operator === ts.SyntaxKind.QuestionQuestionToken ||
        operator === ts.SyntaxKind.BarBarToken
      ) {
        return [
          ...lengths(value.left, depth + 1),
          ...lengths(value.right, depth + 1),
        ];
      }
      if (operator === ts.SyntaxKind.PlusToken) {
        const left = lengths(value.left, depth + 1);
        const right = lengths(value.right, depth + 1);
        if (left.length === 0 && right.length === 0) return [];
        return [
          (left.length > 0 ? Math.max(...left) : PLACEHOLDER_LENGTH) +
            (right.length > 0 ? Math.max(...right) : PLACEHOLDER_LENGTH),
        ];
      }
      return [];
    }
    if (ts.isCallExpression(value)) {
      return referenced(unwrap(value.expression), depth + 1).flatMap(
        (callee) =>
          isFunctionLike(callee)
            ? returnedExpressions(callee).flatMap((returned) =>
                lengths(returned, depth + 1),
              )
            : [],
      );
    }
    if (
      ts.isIdentifier(value) ||
      ts.isPropertyAccessExpression(value) ||
      ts.isElementAccessExpression(value)
    ) {
      return referenced(value, depth + 1).flatMap((target) =>
        isFunctionLike(target) ? [] : lengths(target, depth + 1),
      );
    }
    return [];
  };

  return (node: ts.Node): number[] => lengths(node, 0);
}

/**
 * A tooltip is optional depth: it says where a figure comes from in one short
 * line. A long one is a UX smell, a sign the page itself doesn't explain what
 * the user needs (docs/ux/guidelines.md, "Hover tooltips"). Flags an
 * `InfoTooltip` whose `label` can be longer than the limit, following the
 * label into its copy file. An interpolated value counts as 8 characters,
 * about a formatted amount. A label the rule can't trace (a value from a hook,
 * say) is left alone.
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
