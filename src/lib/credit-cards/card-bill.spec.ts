import { describe, expect, it } from "vitest";

import { cardBillMatch } from "@/lib/credit-cards/card-bill";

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
    "matches %s, which names one of the user's cards",
    (name) => {
      expect(cardBillMatch(name, cards)).toBe("existing-card");
    },
  );

  it("doesn't match a card's name inside another word", () => {
    expect(
      cardBillMatch("Gymnastics", [{ id: "gym", name: "Gym" }]),
    ).toBeUndefined();
  });

  it("matches a very short card name only as the whole name", () => {
    const short = [{ id: "x", name: "X1" }];
    expect(cardBillMatch("X1 rent", short)).toBeUndefined();
  });

  it("checks only the words while the cards haven't loaded", () => {
    expect(cardBillMatch("Rewards Card", undefined)).toBeUndefined();
  });
});
