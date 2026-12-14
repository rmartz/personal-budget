import { FirebaseAuthError } from "firebase-admin/auth";

import { getAdminAuth, getAdminDatabase } from "@/lib/firebase/admin";
import type { TestUserStart } from "@/lib/test-user/test-user-start";

import { buildProfiles } from "./staging-profiles";

// Firebase generates uids from letters and digits only, so no real account can
// have one containing a colon.
export const TEST_USER_UID_PREFIX = "local-test:";

const ALREADY_EXISTS_CODES = new Set([
  "auth/email-already-exists",
  "auth/uid-already-exists",
]);

// Creating first, rather than looking the user up, keeps two simultaneous
// sign-ins on one host from racing. The account gets no password.
async function ensureTestUser(uid: string, name: string): Promise<void> {
  try {
    await getAdminAuth().createUser({
      uid,
      displayName: name,
      email: `${name}@local.staging.test`,
      emailVerified: true,
    });
  } catch (error) {
    if (!(
      error instanceof FirebaseAuthError && ALREADY_EXISTS_CODES.has(error.code)
    )) {
      throw error;
    }
  }
}

/**
 * Creates the named test user if needed, sets its starting data, and returns a
 * custom token for it. Callers must have passed the gate (`./gate`) first.
 */
export async function provisionTestUser(
  name: string,
  start: TestUserStart,
): Promise<string> {
  const uid = `${TEST_USER_UID_PREFIX}${name}`;
  await ensureTestUser(uid, name);
  if (start !== "keep") {
    const profiles = buildProfiles();
    await getAdminDatabase()
      .ref(`/users/${uid}`)
      .set(start === "sample" ? profiles.active : profiles.new);
  }
  return getAdminAuth().createCustomToken(uid);
}
