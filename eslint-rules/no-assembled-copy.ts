import type { TSESTree } from "@typescript-eslint/utils";
import { AST_NODE_TYPES } from "@typescript-eslint/utils";

import { createRule } from "./create-rule.ts";

/**
 * A value read from a copy object: `FOO_COPY.bar` or `FOO_COPY.bar(…)`, or
 * through the `COPY` alias a file may import it as.
 */
function isCopyValue(node: TSESTree.Node): boolean {
  const target =
    node.type === AST_NODE_TYPES.CallExpression ? node.callee : node;
  if (target.type !== AST_NODE_TYPES.MemberExpression) return false;
  let object: TSESTree.Node = target.object;
  while (object.type === AST_NODE_TYPES.MemberExpression) {
    object = object.object;
  }
  return (
    object.type === AST_NODE_TYPES.Identifier &&
    (object.name === "COPY" || object.name.endsWith("_COPY"))
  );
}

/**
 * A sentence built from copy fragments in a component can't be translated as
 * one message: word order and plurals change between languages (#1139). A
 * string with variables belongs in the copy file as one function taking
 * named parameters and returning the whole message. Flags a copy value joined
 * to other text with `+`, or placed in a template literal beside other words
 * or values. Spacing around a single copy value is fine.
 */
export const noAssembledCopy = createRule({
  name: "no-assembled-copy",
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Disallow building a message from copy fragments; make the whole message one copy function.",
    },
    messages: {
      assembled:
        "Make this whole message one function in the copy file, taking its values as parameters, instead of joining copy fragments here.",
    },
    defaultOptions: [],
    schema: [],
  },
  create(context) {
    return {
      BinaryExpression(node) {
        if (node.operator !== "+") return;
        if (isCopyValue(node.left) || isCopyValue(node.right)) {
          context.report({ node, messageId: "assembled" });
        }
      },
      TemplateLiteral(node) {
        if (!node.expressions.some(isCopyValue)) return;
        const hasOtherText = node.quasis.some(
          (quasi) => (quasi.value.cooked ?? "").trim() !== "",
        );
        if (node.expressions.length > 1 || hasOtherText) {
          context.report({ node, messageId: "assembled" });
        }
      },
    };
  },
});
