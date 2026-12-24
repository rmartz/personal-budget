import { intraRepoTarget, resolveRel, scanLinks } from "@rmartz/repo-hygiene";
import { execFileSync } from "child_process";
import { existsSync, readFileSync } from "fs";
import { basename, resolve } from "path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

// repo-hygiene's okf-index check makes every page under docs/ reachable from
// docs/index.md, and its docs-links check fails on a relative link to a file or
// heading that doesn't exist. This spec covers what those two can't see: that
// both actually run in CI, the Markdown outside docs/, and docs-links' roots
// list, which names directories one by one because the check has no whole-repo
// root.
const ROOT = resolve(import.meta.dirname, "..");

const readRepoFile = (path: string) =>
  readFileSync(resolve(ROOT, path), "utf8");

// Untracked files count too (as in agents-md-map.spec.ts), so a new folder
// fails here before it is committed; a deleted file doesn't.
const markdownFiles = execFileSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard", "*.md"],
  { cwd: ROOT, encoding: "utf8" },
)
  .split("\n")
  .filter((path) => path !== "" && existsSync(resolve(ROOT, path)));

interface CheckSettings {
  enabled?: boolean;
  severity?: string;
  roots?: string[];
}

interface HygieneConfig {
  checks?: Partial<Record<string, CheckSettings>>;
}

const hygieneConfig = parse(readRepoFile(".repo-hygiene.yml")) as HygieneConfig;

const docsLinksRoots = hygieneConfig.checks?.["docs-links"]?.roots ?? [];

interface Workflow {
  jobs?: Partial<
    Record<string, { steps?: { uses?: string; with?: { checks?: string } }[] }>
  >;
}

const workflowChecks = Object.values(
  (parse(readRepoFile(".github/workflows/repo-hygiene.yml")) as Workflow)
    .jobs ?? {},
)
  .flatMap((job) => job?.steps ?? [])
  .filter((step) => step.uses?.startsWith("rmartz/repo-hygiene-action@"))
  .flatMap((step) => step.with?.checks?.split(/\s+/) ?? []);

const docsValidate = (
  JSON.parse(readRepoFile("package.json")) as {
    scripts?: Record<string, string>;
  }
).scripts?.["docs:validate"];

const DOCS_CHECKS = ["okf", "okf-index", "docs-links"];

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

// repo-hygiene's own scanner, so "linked" means what it means to okf-index
// (a link shown in code is not a link).
const indexTargets = scanLinks(readRepoFile("docs/index.md")).flatMap(
  ({ href }) => {
    const target = intraRepoTarget(href);
    return target === null ? [] : [resolveRel("docs", target)];
  },
);

describe("Markdown reachability", () => {
  it("runs the docs checks in CI and in docs:validate, at error", () => {
    expect(
      DOCS_CHECKS.filter(
        (check) =>
          !workflowChecks.includes(check) ||
          !(docsValidate ?? "").split(/\s+/).includes(check) ||
          hygieneConfig.checks?.[check]?.enabled === false ||
          hygieneConfig.checks?.[check]?.severity !== "error",
      ),
    ).toEqual([]);
  });

  it("scans every .md file git doesn't ignore for broken links", () => {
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
