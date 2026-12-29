import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", () => ({ getAdminDatabase: vi.fn() }));

import { getAdminDatabase } from "@/lib/firebase/admin";
import { billReferenceClears } from "@/server/data/bill-reference-clears";

const ref = vi.fn();

function store(value: unknown) {
  ref.mockReturnValue({ get: () => Promise.resolve({ val: () => value }) });
}

beforeEach(() => {
  ref.mockReset();
  vi.mocked(getAdminDatabase).mockReturnValue({ ref } as never);
});

describe("billReferenceClears", () => {
  it("names the reference of every Ledger's Bill, deleted ones too", async () => {
    store({
      home: {
        gym: { bill: { cardId: "rewards" }, deletedAt: "2027-01-02" },
        rent: { bill: { payingAccountId: "rewards" } },
        trip: { name: "Trip" },
      },
      pets: { vet: { bill: { cardId: "rewards" } } },
    });
    expect(await billReferenceClears("uid-1", "cardId", "rewards")).toEqual({
      "budgetLedgerSavingsGoals/home/gym/bill/cardId": null,
      "budgetLedgerSavingsGoals/pets/vet/bill/cardId": null,
    });
  });

  it("names only the asked reference", async () => {
    store({ home: { rent: { bill: { cardId: "a", payingAccountId: "a" } } } });
    expect(await billReferenceClears("uid-1", "payingAccountId", "a")).toEqual({
      "budgetLedgerSavingsGoals/home/rent/bill/payingAccountId": null,
    });
  });

  it("clears a Bill whose other reference is unreadable", async () => {
    store({ home: { rent: { bill: { cardId: "a", payingAccountId: 5 } } } });
    expect(await billReferenceClears("uid-1", "cardId", "a")).toEqual({
      "budgetLedgerSavingsGoals/home/rent/bill/cardId": null,
    });
  });

  it("has nothing to clear with no Bills", async () => {
    store(null);
    expect(await billReferenceClears("uid-1", "cardId", "a")).toEqual({});
  });

  it("reads only the caller's Bills", async () => {
    store(null);
    await billReferenceClears("uid-7", "cardId", "a");
    expect(ref).toHaveBeenCalledExactlyOnceWith(
      "users/uid-7/budgetLedgerSavingsGoals",
    );
  });
});
