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

  it("checks only the words while the cards haven't loaded", () => {
    expect(cardBillMatch("Rewards Card", undefined)).toBeUndefined();
  });
});
