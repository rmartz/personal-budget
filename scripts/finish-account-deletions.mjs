#!/usr/bin/env node
/**
 * Finishes account deletions that stopped part way, and prunes old records of
 * finished ones. Owner-run only: agents never run it against production. See
 * docs/authentication.md#deleting-an-account.
 *
 * Usage:
 *   node --env-file=.env.local scripts/finish-account-deletions.mjs \
 *     --project=<firebase-project-id> [--apply]
 *
 * Reads the Admin SDK credentials the app uses (FIREBASE_PROJECT_ID,
 * FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, FIREBASE_DATABASE_URL).
 * `--project` must name the same project, so the target is always stated.
 *
 * Without `--apply` it only prints what it would do. With it, for each
 * unfinished `accountDeletions/{uid}` record it disables the Auth user and
 * revokes its tokens, removes `users/{uid}`, deletes the Auth user and marks
 * the record finished, as `DELETE /api/account` does; and it removes records
 * finished over a day ago, after every token they guarded has expired. Every
 * step is safe to repeat, so it can be run again after a failure.
 */

import { pathToFileURL } from "node:url";

/** A finished record is kept this long, past the 1-hour ID token life. */
export const PRUNE_AFTER_MS = 24 * 60 * 60 * 1000;

const DELETIONS_PATH = "accountDeletions";

export function parseArgs(argv) {
  let apply = false;
  let project;
  for (const arg of argv) {
    if (arg === "--apply") apply = true;
    else if (arg.startsWith("--project=")) project = arg.slice(10);
    else throw new Error(`Unknown argument: ${arg}`);
  }
  if (!project) throw new Error("Name the target with --project=<id>");
  return { apply, project };
}

function isSafeUid(uid) {
  return (
    uid.length > 0 &&
    ![...uid].some((char) => {
      const code = char.charCodeAt(0);
      return ".#$[]/".includes(char) || code < 32 || code === 127;
    })
  );
}

/**
 * Which records to finish (no `finishedAt`) and which to prune (finished over
 * a day before `now`), by uid. A key that couldn't be a uid is skipped.
 */
export function planDeletions(records, now) {
  const finish = [];
  const prune = [];
  for (const [uid, record] of Object.entries(records ?? {})) {
    if (!isSafeUid(uid)) continue;
    const finishedAt =
      typeof record?.finishedAt === "string"
        ? Date.parse(record.finishedAt)
        : Number.NaN;
    if (Number.isNaN(finishedAt)) finish.push(uid);
    else if (now.getTime() - finishedAt > PRUNE_AFTER_MS) prune.push(uid);
  }
  return { finish, prune };
}

async function ignoringMissingUser(step) {
  try {
    await step();
  } catch (error) {
    if (error?.code !== "auth/user-not-found") throw error;
  }
}

/** The steps of `deleteAccount` (src/server/auth/account-deletion.ts). */
export async function finishDeletion({ auth, db, now, uid }) {
  await ignoringMissingUser(async () => {
    await auth.updateUser(uid, { disabled: true });
    await auth.revokeRefreshTokens(uid);
  });
  await db.ref(`users/${uid}`).remove();
  await ignoringMissingUser(() => auth.deleteUser(uid));
  await db
    .ref(`${DELETIONS_PATH}/${uid}`)
    .update({ finishedAt: now.toISOString() });
}

/** Prints the plan, and carries it out when `apply` is set. */
export async function run({ apply, auth, db, log, now }) {
  const snapshot = await db.ref(DELETIONS_PATH).get();
  const { finish, prune } = planDeletions(snapshot.val(), now);
  const verb = apply ? "Finishing" : "Would finish";
  for (const uid of finish) {
    const hasData = (await db.ref(`users/${uid}`).get()).exists();
    log(
      `${verb} the deletion of ${uid} (data ${hasData ? "present" : "gone"})`,
    );
    if (apply) await finishDeletion({ auth, db, now, uid });
  }
  for (const uid of prune) {
    log(`${apply ? "Pruning" : "Would prune"} the finished record of ${uid}`);
    if (apply) await db.ref(`${DELETIONS_PATH}/${uid}`).remove();
  }
  if (finish.length === 0 && prune.length === 0) log("Nothing to do.");
  return { finish, prune };
}

async function main() {
  const { apply, project } = parseArgs(process.argv.slice(2));
  if (process.env.FIREBASE_PROJECT_ID !== project) {
    throw new Error(
      `--project=${project} does not match FIREBASE_PROJECT_ID (${process.env.FIREBASE_PROJECT_ID ?? "unset"})`,
    );
  }
  const { cert, initializeApp } = await import("firebase-admin/app");
  const { getAuth } = await import("firebase-admin/auth");
  const { getDatabase } = await import("firebase-admin/database");
  const app = initializeApp({
    credential: cert({
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
      projectId: project,
    }),
    databaseURL: process.env.FIREBASE_DATABASE_URL,
  });
  console.log(`${apply ? "Applying" : "Dry run"} on ${project}`);
  await run({
    apply,
    auth: getAuth(app),
    db: getDatabase(app),
    log: (line) => {
      console.log(line);
    },
    now: new Date(),
  });
  if (!apply) console.log("Nothing changed. Add --apply to carry this out.");
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    await main();
    process.exit(0);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
