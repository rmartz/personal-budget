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
 * `--project` must name the project both FIREBASE_PROJECT_ID and the database
 * URL belong to, so the target is always stated. `.env.local` holds staging's;
 * for production, point `--env-file` at a file of production's own.
 *
 * Without `--apply` it only prints what it would do. With it, for each
 * unfinished `accountDeletions/{uid}` record it disables the Auth user and
 * revokes its tokens, removes `users/{uid}`, deletes the Auth user and marks
 * the record finished, as `DELETE /api/account` does; and it removes records
 * finished over a day ago, after every token they guarded has expired (a
 * finished record whose data has come back is finished again instead). A uid
 * that fails is reported and the rest go on; the exit code is then 1. Every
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

/**
 * Throws unless FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and
 * FIREBASE_DATABASE_URL all belong to `project`.
 */
export function checkTarget(env, project) {
  if (env.FIREBASE_PROJECT_ID !== project) {
    throw new Error(
      `--project=${project} does not match FIREBASE_PROJECT_ID (${env.FIREBASE_PROJECT_ID ?? "unset"})`,
    );
  }
  if (
    env.FIREBASE_CLIENT_EMAIL?.endsWith(
      `@${project}.iam.gserviceaccount.com`,
    ) !== true
  ) {
    throw new Error(
      `--project=${project} does not match FIREBASE_CLIENT_EMAIL`,
    );
  }
  let host;
  try {
    host = new URL(env.FIREBASE_DATABASE_URL ?? "").hostname;
  } catch {
    host = "";
  }
  if (!host.startsWith(`${project}-default-rtdb.`)) {
    throw new Error(
      `--project=${project} does not match FIREBASE_DATABASE_URL (${host || "unset"})`,
    );
  }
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

/** Whether `users/{uid}` holds anything, reading at most one child. */
async function hasData(db, uid) {
  const snapshot = await db
    .ref(`users/${uid}`)
    .orderByKey()
    .limitToFirst(1)
    .get();
  return snapshot.exists();
}

/** The steps of `deleteAccount` (src/server/auth/account-deletion.ts). */
export async function finishDeletion({ auth, db, now, uid }) {
  await ignoringMissingUser(async () => {
    await auth.updateUser(uid, { disabled: true });
    await auth.revokeRefreshTokens(uid);
  });
  await db.ref(`users/${uid}`).remove();
  await ignoringMissingUser(() => auth.deleteUser(uid));
  await db.ref(`users/${uid}`).remove();
  await db
    .ref(`${DELETIONS_PATH}/${uid}`)
    .update({ finishedAt: now.toISOString() });
}

/**
 * Prints the plan, and carries it out when `apply` is set. Returns the plan
 * and the uids whose step failed.
 */
export async function run({ apply, auth, db, log, now }) {
  const snapshot = await db.ref(DELETIONS_PATH).get();
  const plan = planDeletions(snapshot.val(), now);
  const finish = [];
  const prune = [];
  const failed = [];
  const attempt = async (uid, step) => {
    try {
      await step();
    } catch (error) {
      failed.push(uid);
      log(
        `Failed on ${uid}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  };
  const finishOne = async (uid) => {
    finish.push(uid);
    const present = await hasData(db, uid);
    log(
      `${apply ? "Finishing" : "Would finish"} the deletion of ${uid} (data ${present ? "present" : "gone"})`,
    );
    if (apply) await finishDeletion({ auth, db, now, uid });
  };
  for (const uid of plan.finish) {
    await attempt(uid, () => finishOne(uid));
  }
  for (const uid of plan.prune) {
    await attempt(uid, async () => {
      // Data back under a finished deletion is finished again, not pruned.
      if (await hasData(db, uid)) {
        await finishOne(uid);
        return;
      }
      prune.push(uid);
      log(`${apply ? "Pruning" : "Would prune"} the finished record of ${uid}`);
      if (apply) await db.ref(`${DELETIONS_PATH}/${uid}`).remove();
    });
  }
  if (plan.finish.length === 0 && plan.prune.length === 0)
    log("Nothing to do.");
  return { failed, finish, prune };
}

async function main() {
  const { apply, project } = parseArgs(process.argv.slice(2));
  checkTarget(process.env, project);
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
  const { failed } = await run({
    apply,
    auth: getAuth(app),
    db: getDatabase(app),
    log: (line) => {
      console.log(line);
    },
    now: new Date(),
  });
  if (!apply) console.log("Nothing changed. Add --apply to carry this out.");
  if (failed.length > 0) {
    throw new Error(`${String(failed.length)} failed; run it again to retry.`);
  }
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
