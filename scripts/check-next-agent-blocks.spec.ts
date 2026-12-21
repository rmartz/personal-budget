import { describe, expect, it } from "vitest";

import { findGeneratedBlocks } from "./check-next-agent-blocks.mjs";

describe("findGeneratedBlocks", () => {
  it("finds nothing in hand-authored text", () => {
    const content = "# Code Standards\n\n- Always use `pnpm`.\n";
    expect(findGeneratedBlocks(content)).toEqual([]);
  });

  it("names the agent rules block", () => {
    const content =
      "# Code Standards\n\n<!-- BEGIN:nextjs-agent-rules -->\nx\n<!-- END:nextjs-agent-rules -->\n";
    expect(findGeneratedBlocks(content)).toEqual(["nextjs-agent-rules"]);
  });

  it("names every block, including ones a later version may add", () => {
    const content =
      "<!-- BEGIN:nextjs-agent-upgrade -->\n<!-- END:nextjs-agent-upgrade -->\n" +
      "<!--BEGIN:nextjs-agent-feedback-->\n";
    expect(findGeneratedBlocks(content)).toEqual([
      "nextjs-agent-upgrade",
      "nextjs-agent-feedback",
    ]);
  });

  it("ignores a mention of the marker name outside a comment", () => {
    const content = "Never commit a `BEGIN:nextjs-agent-rules` block.\n";
    expect(findGeneratedBlocks(content)).toEqual([]);
  });
});
