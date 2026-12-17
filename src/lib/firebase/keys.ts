/** Which strings the Realtime Database can store as one path segment. */

const MAX_KEY_BYTES = 768;
// Firebase refuses these in a key, as well as ASCII control characters.
const FORBIDDEN_KEY_CHARACTERS = /[.#$[\]/]/;
// JavaScript drops or mangles this key when it builds an object, so a value
// stored under it can't be read back reliably.
const PROTOTYPE_KEY = "__proto__";

function hasControlCharacter(key: string): boolean {
  for (let index = 0; index < key.length; index++) {
    const code = key.charCodeAt(index);
    if (code < 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/** Whether `key` can be stored, and read back, as one path segment. */
export function isStorableKey(key: string): boolean {
  return (
    key.length > 0 &&
    key !== PROTOTYPE_KEY &&
    !FORBIDDEN_KEY_CHARACTERS.test(key) &&
    !hasControlCharacter(key) &&
    new TextEncoder().encode(key).byteLength <= MAX_KEY_BYTES
  );
}
