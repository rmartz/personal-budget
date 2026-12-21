import { z } from "zod";

// The alphabet of Firebase push keys, in ASCII order, so keys sort by time.
const PUSH_CHARS =
  "-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz";
const TIME_CHARS = 8;
const RANDOM_CHARS = 12;

/**
 * A key for a new record, made in the browser before it is sent to be
 * created, in the same form as a Firebase push key: 8 characters of time, so
 * records keep sorting in the order they were added (by the browser's clock),
 * then 12 random ones. A create dialog holds one until it closes
 * (`useRecordKey`) and sends it with every attempt, so a retry after a lost
 * response finds the record the first attempt wrote instead of adding another
 * (#985).
 */
export function newRecordKey(now: number = Date.now()): string {
  let time = now;
  const timeChars: string[] = [];
  for (let i = 0; i < TIME_CHARS; i++) {
    timeChars.unshift(PUSH_CHARS.charAt(time % 64));
    time = Math.floor(time / 64);
  }
  const random = crypto.getRandomValues(new Uint8Array(RANDOM_CHARS));
  const randomChars = Array.from(random, (byte) =>
    PUSH_CHARS.charAt(byte % 64),
  );
  return [...timeChars, ...randomChars].join("");
}

/**
 * A record key sent by the client: a push key's 20 characters from its
 * alphabet, so it is always a legal single database key.
 */
export const recordKeySchema = z
  .string()
  .regex(/^[-0-9A-Za-z_]{20}$/, "id must be a 20-character push key");
