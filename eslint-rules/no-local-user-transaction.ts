import type { TSESTree } from "@typescript-eslint/utils";
import { AST_NODE_TYPES } from "@typescript-eslint/utils";

import { createRule } from "./create-rule.ts";

/** True for `` `users/${uid}` ``: a path to one user's whole data. */
function isUserRootPath(node: TSESTree.Node | undefined): boolean {
  return (
    node?.type === AST_NODE_TYPES.TemplateLiteral &&
    node.expressions.length === 1 &&
    node.quasis[0]?.value.cooked === "users/" &&
    node.quasis[1]?.value.cooked === ""
  );
}

/** True for `ref(db, `users/${uid}`)`. */
function isUserRootRef(node: TSESTree.Node | undefined): boolean {
  return (
    node?.type === AST_NODE_TYPES.CallExpression &&
    node.callee.type === AST_NODE_TYPES.Identifier &&
    node.callee.name === "ref" &&
    isUserRootPath(node.arguments[node.arguments.length - 1])
  );
}

/** True for an options object literal with `applyLocally: false`. */
function setsApplyLocallyFalse(node: TSESTree.Node | undefined): boolean {
  return (
    node?.type === AST_NODE_TYPES.ObjectExpression &&
    node.properties.some(
      (property) =>
        property.type === AST_NODE_TYPES.Property &&
        property.key.type === AST_NODE_TYPES.Identifier &&
        property.key.name === "applyLocally" &&
        property.value.type === AST_NODE_TYPES.Literal &&
        property.value.value === false,
    )
  );
}

/**
 * A Firebase `runTransaction` over `users/${uid}` must pass
 * `{ applyLocally: false }`. Its update function returns `null` unchanged
 * when nothing is cached yet, so Firebase retries with what is stored. With
 * the default `applyLocally: true` that first pass is shown locally: every
 * listener under the user briefly sees their data as gone, and pages that
 * wait for their data unmount, losing their state (#827, #829).
 */
export const noLocalUserTransaction = createRule({
  name: "no-local-user-transaction",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require `{ applyLocally: false }` on a runTransaction over a user's whole data.",
    },
    messages: {
      applyLocally:
        "Pass `{ applyLocally: false }` to a runTransaction over `users/${uid}`: a first pass on an empty cache would briefly show the user's data as gone.",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (
          node.callee.type !== AST_NODE_TYPES.Identifier ||
          node.callee.name !== "runTransaction" ||
          !isUserRootRef(node.arguments[0]) ||
          setsApplyLocallyFalse(node.arguments[2])
        )
          return;
        context.report({ node, messageId: "applyLocally" });
      },
    };
  },
});
