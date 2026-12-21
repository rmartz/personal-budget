#!/usr/bin/env node
/**
 * Fails when an AGENTS.md holds a block that `next dev` generated (#825).
 *
 * AGENTS.md is hand-authored. next.config.ts turns the generation off
 * (`agentRules: false`, `experimental.agentUpgrade: false`); this check backs
 * that up, so a block a later Next.js version writes can't be committed.
 * Every such block opens with a `<!-- BEGIN:nextjs-agent-... -->` marker.
 *
 * With file arguments (as lint-staged passes them) it checks those files;
 * with none it checks every AGENTS.md git tracks (as CI runs it).
 * It only reports: remove the block by hand, it never rewrites the file.
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { relative } from "node:path";
import { pathToFileURL } from "node:url";

const MARKER = /<!--\s*BEGIN:(nextjs-agent-[\w-]*)\s*-->/g;

/** The names of the generated blocks in `content`, in order. */
export function findGeneratedBlocks(content) {
  return [...content.matchAll(MARKER)].map((match) => match[1]);
}

function trackedAgentsFiles() {
  return execFileSync("git", ["ls-files", "AGENTS.md", "**/AGENTS.md"], {
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);
}

function main() {
  const args = process.argv.slice(2);
  const files = args.length > 0 ? args : trackedAgentsFiles();
  let failed = false;
  for (const file of files) {
    for (const block of findGeneratedBlocks(readFileSync(file, "utf8"))) {
      console.error(
        `${relative(process.cwd(), file)}: holds the "${block}" block that \`next dev\` generated. ` +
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
