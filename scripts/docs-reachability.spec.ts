import { execFileSync } from "child_process";
import { readFileSync } from "fs";
import { basename, dirname, relative, resolve } from "path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

// repo-hygiene's okf-index check makes every page under docs/ reachable from
// docs/index.md, and its docs-links check fails on a relative link to a file or
// heading that doesn't exist. This spec covers what those two can't see: the
// Markdown outside docs/, and docs-links' roots list, which names directories
// one by one because the check has no whole-repo root.
const ROOT = resolve(import.meta.dirname, "..");

const markdownFiles = execFileSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard", "*.md"],
  { cwd: ROOT, encoding: "utf8" },
)
  .split("\n")
  .filter((path) => path !== "");

interface HygieneConfig {
  checks?: { "docs-links"?: { roots?: string[] } };
}

const hygieneConfig = parse(
  readFileSync(resolve(ROOT, ".repo-hygiene.yml"), "utf8"),
) as HygieneConfig;

const docsLinksRoots = hygieneConfig.checks?.["docs-links"]?.roots ?? [];

const isUnder = (path: string, root: string) =>
  path === root || path.startsWith(`${root}/`);

// Markdown outside docs/ that needs no link from docs/index.md:
// - README.md is the repository's landing page, the start of navigation.
// - Every CLAUDE.md is a bare `@AGENTS.md` wrapper (md-pairing enforces it).
// - A nested AGENTS.md is listed in the root AGENTS.md directive map
//   (agents-md-map.spec.ts), and the root AGENTS.md is linked from docs/index.md.
const isExempt = (path: string) =>
  path === "README.md" ||
  basename(path) === "CLAUDE.md" ||
  (basename(path) === "AGENTS.md" && path !== "AGENTS.md");

const indexTargets = [
  ...readFileSync(resolve(ROOT, "docs/index.md"), "utf8").matchAll(
    /\]\(([^)\s#]+)(?:#[^)\s]*)?\)/g,
  ),
].flatMap(([, href]) =>
  href === undefined || /^[a-z]+:/i.test(href)
    ? []
    : [relative(ROOT, resolve(ROOT, dirname("docs/index.md"), href))],
);

describe("Markdown reachability", () => {
  it("scans every tracked .md file for broken links", () => {
    expect(
      markdownFiles.filter(
        (path) => !docsLinksRoots.some((root) => isUnder(path, root)),
      ),
    ).toEqual([]);
  });

  it("links every .md file outside docs/ from docs/index.md", () => {
    expect(
      markdownFiles.filter(
        (path) =>
          !isUnder(path, "docs") &&
          !isExempt(path) &&
          !indexTargets.includes(path),
      ),
    ).toEqual([]);
  });
});
