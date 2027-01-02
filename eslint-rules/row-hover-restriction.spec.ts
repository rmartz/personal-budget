import * as parser from "@typescript-eslint/parser";
import { Linter } from "eslint";
import { describe, expect, it } from "vitest";

import { noRestrictedSyntax } from "./restrictions.ts";

function messagesFor(jsx: string): string[] {
  return new Linter()
    .verify(
      `export const row = ${jsx};`,
      {
        files: ["**/*.tsx"],
        languageOptions: {
          parser,
          parserOptions: { ecmaFeatures: { jsx: true } },
        },
        rules: { "no-restricted-syntax": ["error", ...noRestrictedSyntax] },
      },
      "row.tsx",
    )
    .map(({ message }) => message);
}

describe("no hover background of a row's own", () => {
  it.each([
    '<tr className="hover:bg-muted/50" />',
    "<li className={cn(`flex hover:bg-muted ${tone}`)} />",
    '<tbody className="hover:bg-muted" />',
    '<Row className="hover:bg-muted" />',
    '<SwipeReveal className="hover:bg-muted" />',
    '<WorkedFigureRow className="hover:bg-muted" />',
    '<SwipeRevealRow className="hover:bg-muted" />',
    '<SwipeReveal><div className="hover:bg-muted" /></SwipeReveal>',
  ])("blocks %s", (jsx) => {
    expect(messagesFor(jsx)).toEqual([
      expect.stringContaining("alternating-row hoverable-row"),
    ]);
  });

  it.each([
    '<tr className="alternating-row hoverable-row" />',
    '<li><a className="hover:bg-muted" /></li>',
  ])("allows %s", (jsx) => {
    expect(messagesFor(jsx)).toEqual([]);
  });
});
