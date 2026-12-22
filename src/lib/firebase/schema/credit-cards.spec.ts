import { describe, expect, it } from "vitest";

import {
  creditCardToFirebase,
  firebaseToCreditCard,
} from "@/lib/firebase/schema/credit-cards";

describe("credit card schema", () => {
  it("stores only the name", () => {
    expect(creditCardToFirebase({ name: "Rewards Card" })).toEqual({
      name: "Rewards Card",
    });
  });

  it("takes the id from the record's key", () => {
    expect(firebaseToCreditCard("card-7", { name: "Rewards Card" })).toEqual({
      id: "card-7",
      name: "Rewards Card",
    });
  });

  it("round-trips its paying and reserve accounts", () => {
    const card = {
      name: "Rewards Card",
      payingAccountId: "checking",
      reserveAccountId: "savings",
    };
    expect(firebaseToCreditCard("card-7", creditCardToFirebase(card))).toEqual({
      id: "card-7",
      ...card,
    });
  });

  it.each([
    ["a missing name", {}],
    ["a name that isn't text", { name: 5 }],
  ])("rejects %s", (_name, stored) => {
    expect(() => firebaseToCreditCard("card-7", stored)).toThrow();
  });
});
