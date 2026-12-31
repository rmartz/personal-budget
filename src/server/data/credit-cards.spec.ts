import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", () => ({
  getAdminDatabase: vi.fn(),
}));

import { getAdminDatabase } from "@/lib/firebase/admin";
import {
  createCreditCard,
  deleteCreditCard,
  listCreditCards,
  updateCreditCard,
} from "@/server/data/credit-cards";

const get = vi.fn();
const push = vi.fn();
const set = vi.fn();
const update = vi.fn();
const child = vi.fn();
const ref = vi.fn();

beforeEach(() => {
  child.mockReturnValue({ child, get, push, set, update });
  ref.mockReturnValue({ child, get, update });
  push.mockReturnValue({ key: "new-card" });
  vi.mocked(getAdminDatabase).mockReturnValue({ ref } as never);
});

afterEach(() => {
  vi.clearAllMocks();
});

function stored(value: unknown) {
  get.mockResolvedValue({ exists: () => value !== null, val: () => value });
}

describe("listCreditCards", () => {
  it("returns no cards when none are stored", async () => {
    stored(null);
    expect(await listCreditCards("uid-1")).toEqual([]);
  });

  it("returns the stored cards with their ids", async () => {
    stored({ rewards: { name: "Rewards Card" } });
    expect(await listCreditCards("uid-1")).toEqual([
      { id: "rewards", name: "Rewards Card" },
    ]);
  });

  it("reads the caller's own data", async () => {
    stored(null);
    await listCreditCards("uid-7");
    expect(ref).toHaveBeenCalledWith("users/uid-7");
  });
});

describe("createCreditCard", () => {
  it("stores the card", async () => {
    await createCreditCard("uid-1", { name: "Rewards Card" });
    expect(set).toHaveBeenCalledExactlyOnceWith({ name: "Rewards Card" });
  });

  it("returns the card with its new id", async () => {
    expect(await createCreditCard("uid-1", { name: "Rewards Card" })).toEqual({
      id: "new-card",
      name: "Rewards Card",
    });
  });

  it("adds the card at the key it is given", async () => {
    await createCreditCard("uid-1", { name: "Rewards Card" }, "client-key");
    expect(child).toHaveBeenLastCalledWith("client-key");
  });

  it("makes no push key when given one", async () => {
    await createCreditCard("uid-1", { name: "Rewards Card" }, "client-key");
    expect(push).not.toHaveBeenCalled();
  });
});

describe("updateCreditCard", () => {
  it("renames the card", async () => {
    stored({ name: "Rewards Card" });
    await updateCreditCard("uid-1", "rewards", { name: "Travel card" });
    expect(update).toHaveBeenCalledExactlyOnceWith({
      dueDay: null,
      name: "Travel card",
      payingAccountId: null,
      reserveAccountId: null,
    });
  });

  it("writes the accounts the card names", async () => {
    stored({ name: "Rewards Card" });
    await updateCreditCard("uid-1", "rewards", {
      name: "Rewards Card",
      payingAccountId: "thrift",
      reserveAccountId: "savings",
    });
    expect(update).toHaveBeenCalledExactlyOnceWith({
      dueDay: null,
      name: "Rewards Card",
      payingAccountId: "thrift",
      reserveAccountId: "savings",
    });
  });

  it("writes the card's due day", async () => {
    stored({ name: "Rewards Card" });
    await updateCreditCard("uid-1", "rewards", {
      dueDay: 9,
      name: "Rewards Card",
    });
    expect(update).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ dueDay: 9 }),
    );
  });

  it("does not create a card that does not exist", async () => {
    stored(null);
    await updateCreditCard("uid-1", "gone", { name: "Travel card" });
    expect(update).not.toHaveBeenCalled();
  });

  it("returns undefined for a card that does not exist", async () => {
    stored(null);
    expect(
      await updateCreditCard("uid-1", "gone", { name: "Travel card" }),
    ).toBeUndefined();
  });
});

describe("deleteCreditCard", () => {
  it("removes the card and moves only its Bills to the Primary account", async () => {
    stored({
      home: {
        gym: { bill: { cardId: "store" } },
        rent: { bill: {} },
        streaming: { bill: { cardId: "rewards" } },
        trip: { name: "Trip" },
      },
    });
    await deleteCreditCard("uid-1", "rewards");
    expect(update).toHaveBeenCalledExactlyOnceWith({
      "creditCards/rewards": null,
      "budgetLedgerSavingsGoals/home/streaming/bill/cardId": null,
    });
  });

  it("removes the card when there are no Bills", async () => {
    stored(null);
    await deleteCreditCard("uid-1", "rewards");
    expect(update).toHaveBeenCalledExactlyOnceWith({
      "creditCards/rewards": null,
    });
  });
});
