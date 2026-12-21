import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", () => ({ getAdminDatabase: vi.fn() }));

import { getAdminDatabase } from "@/lib/firebase/admin";
import { findExistingRecord } from "@/server/data/existing-record";

const get = vi.fn();
const ref = vi.fn();
const KEY = "-OaBcDeFgHiJkLmNopqr";

function stored(value: unknown) {
  get.mockResolvedValue({ exists: () => value !== null, val: () => value });
}

beforeEach(() => {
  ref.mockReturnValue({ get });
  vi.mocked(getAdminDatabase).mockReturnValue({ ref } as never);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("findExistingRecord", () => {
  it("finds nothing without a key", async () => {
    expect(await findExistingRecord("uid-1", "creditCards", undefined)).toEqual(
      { found: false },
    );
  });

  it("reads the record at the key", async () => {
    stored(null);
    await findExistingRecord("uid-1", "creditCards", KEY);
    expect(ref).toHaveBeenCalledExactlyOnceWith(
      `users/uid-1/creditCards/${KEY}`,
    );
  });

  it("finds nothing when nothing is stored at the key", async () => {
    stored(null);
    expect(await findExistingRecord("uid-1", "creditCards", KEY)).toEqual({
      found: false,
    });
  });

  it("finds what is stored at the key", async () => {
    stored({ name: "Rewards Card" });
    expect(await findExistingRecord("uid-1", "creditCards", KEY)).toEqual({
      data: { name: "Rewards Card" },
      found: true,
      key: KEY,
    });
  });
});
