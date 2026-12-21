#!/usr/bin/env node
/**
 * Fails when an AGENTS.md holds a block that `next dev` generated (#825).
 *
 * AGENTS.md is hand-authored. next.config.ts turns the generation off
 * (`agentRules: false`, `experimental.agentUpgrade: false`); this check backs
 * that up, so a block a later Next.js version writes can't be committed.
 * Every such block opens with a `<!-- BEGIN:nextjs-agent-... -->` marker.
 *
 * With `--staged` (as the pre-commit hooks run it) it checks the staged
 * content of every AGENTS.md about to be committed; with no argument it checks
 * every AGENTS.md git tracks, as it is on disk (as CI runs it).
 * It only reports: remove the block by hand, it never rewrites the file.
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const MARKER = /<!--\s*BEGIN:(nextjs-agent-[\w-]*)\s*-->/g;
const AGENTS_FILES = ["AGENTS.md", "**/AGENTS.md"];

/** The names of the generated blocks in `content`, in order. */
export function findGeneratedBlocks(content) {
  return [...content.matchAll(MARKER)].map((match) => match[1]);
}

function git(args) {
  return execFileSync("git", args, { encoding: "utf8" });
}

// -z: unquoted, NUL-separated paths, so any file name reads back as is.
function paths(output) {
  return output.split("\0").filter(Boolean);
}

function stagedFiles() {
  return paths(
    git([
      "diff",
      "--cached",
      "--name-only",
      "-z",
      "--diff-filter=ACMR",
      "--",
      ...AGENTS_FILES,
    ]),
  ).map((file) => ({ file, content: git(["show", `:${file}`]) }));
}

function trackedFiles() {
  return paths(git(["ls-files", "-z", "--", ...AGENTS_FILES])).map((file) => ({
    file,
    content: readFileSync(file, "utf8"),
  }));
}

function main() {
  const files = process.argv.includes("--staged")
    ? stagedFiles()
    : trackedFiles();
  let failed = false;
  for (const { file, content } of files) {
    for (const block of findGeneratedBlocks(content)) {
      console.error(
        `${file}: holds the "${block}" block that \`next dev\` generated. ` +
          "Remove it from BEGIN to END: AGENTS.md is hand-authored (#825).",
      );
      failed = true;
    }
  }
  if (failed) process.exitCode = 1;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main();
}
