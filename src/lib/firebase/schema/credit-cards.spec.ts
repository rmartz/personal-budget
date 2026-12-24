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

  it("round-trips its due day", () => {
    const card = { dueDay: 21, name: "Rewards Card" };
    expect(
      firebaseToCreditCard("card-7", creditCardToFirebase(card)).dueDay,
    ).toBe(21);
  });

  it("leaves out an unset due day", () => {
    expect(
      creditCardToFirebase({ dueDay: undefined, name: "Rewards Card" }),
    ).not.toHaveProperty("dueDay");
  });

  it.each([
    ["a missing name", {}],
    ["a name that isn't text", { name: 5 }],
    ["a due day past the 31st", { dueDay: 32, name: "Rewards Card" }],
    ["a due day that isn't whole", { dueDay: 1.5, name: "Rewards Card" }],
  ])("rejects %s", (_name, stored) => {
    expect(() => firebaseToCreditCard("card-7", stored)).toThrow();
  });
});
