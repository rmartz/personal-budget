import { describe, expect, it } from "vitest";

import { newRecordKey, recordKeySchema } from "@/lib/firebase/record-key";

describe("newRecordKey", () => {
  it("is a valid record key", () => {
    expect(recordKeySchema.safeParse(newRecordKey()).success).toBe(true);
  });

  it("sorts after a key made earlier", () => {
    const earlier = newRecordKey(Date.UTC(2026, 11, 20, 18, 0, 0));
    const later = newRecordKey(Date.UTC(2026, 11, 20, 18, 0, 1));
    expect(earlier < later).toBe(true);
  });

  it("differs between two keys made at the same moment", () => {
    const now = Date.UTC(2026, 11, 20, 18, 0, 0);
    expect(newRecordKey(now)).not.toBe(newRecordKey(now));
  });
});

describe("recordKeySchema", () => {
  it.each([
    ["an empty key", ""],
    ["a path", "-OaBcDeFgHiJkLmN/opq"],
    ["a key with a dot", "-OaBcDeFgHiJkLmN.opq"],
    ["a key of the wrong length", "-OaBcDeFg"],
  ])("refuses %s", (_name, key) => {
    expect(recordKeySchema.safeParse(key).success).toBe(false);
  });

  it("accepts a push key", () => {
    expect(recordKeySchema.safeParse("-OaBcDeFgHiJkLmNopqr").success).toBe(
      true,
    );
  });
});
