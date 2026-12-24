import { z } from "zod";

import { readOrReport } from "@/lib/firebase/read-or-report";
import { Posture } from "@/lib/firebase/schema/investments";

const StoredUserSettingsSchema = z.object({
  primaryAccountId: z.unknown().optional(),
  reconciliationPosture: z.unknown().optional(),
});

export interface FirebaseUserSettings {
  primaryAccountId?: string;
  reconciliationPosture?: string;
}

export interface UserSettings {
  /**
   * The Everyday account the user chose to move money through (#1212).
   * Absent, Reconcile infers it from the month's targets.
   */
  primaryAccountId?: string;
  reconciliationPosture: Posture;
}

const PostureSchema = z.enum(Posture);

// User settings must never crash the app on a bad value: an unknown or absent
// posture falls back to Balanced rather than throwing. An unknown one is the
// user's choice being lost, so it is reported like any unreadable record.
function readPosture(stored: unknown): Posture {
  if (stored === undefined) return Posture.Balanced;
  return (
    readOrReport("settings/reconciliationPosture", () =>
      PostureSchema.parse(stored),
    ) ?? Posture.Balanced
  );
}

const AccountIdSchema = z.string().min(1);

/**
 * The chosen Primary account's id, or undefined when none is chosen. A value
 * that isn't an id is reported and read as none, so Reconcile infers it.
 */
export function readPrimaryAccountId(stored: unknown): string | undefined {
  if (stored === undefined || stored === null) return undefined;
  return readOrReport("settings/primaryAccountId", () =>
    AccountIdSchema.parse(stored),
  );
}

export function firebaseToUserSettings(data: unknown): UserSettings {
  const stored = StoredUserSettingsSchema.parse(data);
  const primaryAccountId = readPrimaryAccountId(stored.primaryAccountId);
  return {
    ...(primaryAccountId !== undefined ? { primaryAccountId } : {}),
    reconciliationPosture: readPosture(stored.reconciliationPosture),
  };
}

export function userSettingsToFirebase(
  settings: Partial<UserSettings>,
): FirebaseUserSettings {
  return {
    ...(settings.primaryAccountId !== undefined
      ? { primaryAccountId: settings.primaryAccountId }
      : {}),
    ...(settings.reconciliationPosture !== undefined
      ? { reconciliationPosture: settings.reconciliationPosture }
      : {}),
  };
}
