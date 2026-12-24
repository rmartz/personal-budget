import { execFileSync } from "child_process";
import { existsSync, readFileSync } from "fs";
import { relative, resolve } from "path";
import { describe, expect, it } from "vitest";

// The root AGENTS.md's "Directive Map" is how an agent learns that an area has
// directives of its own before it touches a file there: Claude Code loads a
// nested AGENTS.md only on a read or edit in its directory, and some agents read
// only the files above their starting folder. An AGENTS.md missing from the map
// is one no agent is told to read.
const ROOT = resolve(import.meta.dirname, "..");

const rootAgentsMd = readFileSync(resolve(ROOT, "AGENTS.md"), "utf8");

const mapSection =
  /## Directive Map\n([\s\S]*?)\n## /.exec(rootAgentsMd)?.[1] ?? "";

const mappedPaths = [
  ...mapSection.matchAll(/\]\(([^)]+AGENTS\.md)\)/g),
].flatMap(([, path]) =>
  path === undefined ? [] : [relative(ROOT, resolve(ROOT, path))],
);

const nestedAgentsFiles = execFileSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard", "**/AGENTS.md"],
  { cwd: ROOT, encoding: "utf8" },
)
  .split("\n")
  .filter((path) => path !== "" && existsSync(resolve(ROOT, path)));

describe("root AGENTS.md directive map", () => {
  it("lists every nested AGENTS.md", () => {
    expect(
      nestedAgentsFiles.filter((path) => !mappedPaths.includes(path)),
    ).toEqual([]);
  });

  it("links only files that exist", () => {
    expect(
      mappedPaths.filter((path) => !existsSync(resolve(ROOT, path))),
    ).toEqual([]);
  });
});
