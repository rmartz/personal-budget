import { describe, expect, it } from "vitest";

import {
  cardBillMatch,
  normalizeExpenseName,
} from "@/lib/credit-cards/card-bill";

const cards = [{ id: "rewards", name: "Rewards Card" }];

describe("cardBillMatch", () => {
  it.each([
    "Credit card",
    "credit-card bill",
    "Creditcard",
    "Card payment",
    "Store card bill",
    "Card balance",
    "Credit cards",
    "Card payments",
    "Visa",
    "Mastercard bill",
    "AMEX",
    "American Express",
  ])("reads %s as a card's bill", (name) => {
    expect(cardBillMatch(name, cards)).toBe("card-bill");
  });

  it.each(["Rent", "Electric Bill", "Gym Membership", "Cardio class", ""])(
    "doesn't read %s as a card's bill",
    (name) => {
      expect(cardBillMatch(name, cards)).toBeUndefined();
    },
  );

  it("matches one of the user's cards by name, ignoring case and spaces", () => {
    expect(cardBillMatch("  rewards card ", cards)).toBe("existing-card");
  });

  it.each(["Rewards Card payment", "Bill for rewards card"])(
    "matches %s, the bill of one of the user's cards",
    (name) => {
      expect(cardBillMatch(name, cards)).toBe("existing-card");
    },
  );

  it("doesn't match a purchase at a store a card is named after", () => {
    const store = [{ id: "store", name: "Gizmo Mart" }];
    expect(cardBillMatch("Gizmo Mart membership", store)).toBeUndefined();
  });

  it("doesn't count a bill word that is part of the card's name", () => {
    const balance = [{ id: "balance", name: "Balance Rewards" }];
    expect(cardBillMatch("Balance Rewards groceries", balance)).toBeUndefined();
  });

  it("matches the bill of a card whose name has a bill word", () => {
    const balance = [{ id: "balance", name: "Balance Rewards" }];
    expect(cardBillMatch("Balance Rewards bill", balance)).toBe(
      "existing-card",
    );
  });

  it("doesn't count a card's name twice as its bill", () => {
    const balance = [{ id: "balance", name: "Balance Rewards" }];
    expect(
      cardBillMatch("Balance Rewards at Balance Rewards", balance),
    ).toBeUndefined();
  });

  it("matches a card whose name is spelled with a combining accent", () => {
    const cafe = [{ id: "cafe", name: "Caf\u00e9 Card" }];
    expect(cardBillMatch("Cafe\u0301 Card bill", cafe)).toBe("existing-card");
  });

  it("doesn't match a card's name inside another word", () => {
    const gym = [{ id: "gym", name: "Gym" }];
    expect(cardBillMatch("Gymnastics bill", gym)).toBeUndefined();
  });

  it("doesn't match a card's name before an accented letter", () => {
    const caf = [{ id: "caf", name: "Caf" }];
    expect(cardBillMatch("Café bill", caf)).toBeUndefined();
  });

  it("matches a card whose name has extra spaces", () => {
    const spaced = [{ id: "spaced", name: "Rewards  Card" }];
    expect(cardBillMatch("rewards card bill", spaced)).toBe("existing-card");
  });

  it("matches a very short card name as the whole name", () => {
    const short = [{ id: "x", name: "X1" }];
    expect(cardBillMatch("x1", short)).toBe("existing-card");
  });

  it("doesn't match a very short card name inside a longer name", () => {
    const short = [{ id: "x", name: "X1" }];
    expect(cardBillMatch("X1 bill", short)).toBeUndefined();
  });

  it("checks only the words while the cards haven't loaded", () => {
    expect(cardBillMatch("Rewards Card", undefined)).toBeUndefined();
  });
});

describe("normalizeExpenseName", () => {
  it("lowercases, trims and single-spaces a name", () => {
    expect(normalizeExpenseName("  Card   Payment ")).toBe("card payment");
  });
});
