#!/usr/bin/env node
/**
 * Checks that the built browser bundle initialises Sentry.
 *
 * Next.js finds the browser entry point by file name, so a wrong or outdated
 * name fails silently: the build passes and client errors are never reported
 * (#514). `src/instrumentation-client.ts` is the only client code that reads
 * NEXT_PUBLIC_SENTRY_DSN, so the DSN appears in a client chunk only when the
 * build picked that file up.
 *
 * Run `pnpm build` first, with the same NEXT_PUBLIC_SENTRY_DSN set. Any value
 * works, since nothing is sent. Exits 0 if a client chunk contains the DSN, 1
 * otherwise.
 */

import { existsSync, readdirSync, readFileSync } from "fs";
import { join } from "path";

const chunksDir = join(".next", "static", "chunks");
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (!dsn) {
  console.error("error: set NEXT_PUBLIC_SENTRY_DSN to the value built with.");
  process.exit(1);
}
if (!existsSync(chunksDir)) {
  console.error(`error: ${chunksDir} not found — run \`pnpm build\` first.`);
  process.exit(1);
}

const chunk = readdirSync(chunksDir, { recursive: true })
  .filter((file) => file.endsWith(".js"))
  .find((file) => readFileSync(join(chunksDir, file), "utf8").includes(dsn));

if (chunk === undefined) {
  console.error(
    "FAIL: no client chunk contains the Sentry DSN, so the browser never initialises Sentry. Check that src/instrumentation-client.ts exists and calls initSentry, and that this Next.js version still loads that file name.",
  );
  process.exit(1);
}
console.log(`ok: the Sentry DSN is in client chunk ${chunk}`);
