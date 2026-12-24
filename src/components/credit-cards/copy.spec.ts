import { describe, expect, it } from "vitest";

import { CARD_PAYMENT_COPY } from "@/components/credit-cards/copy";

describe("CARD_PAYMENT_COPY.dueDayOption", () => {
  it.each([
    [1, "1st"],
    [2, "2nd"],
    [3, "3rd"],
    [4, "4th"],
    [11, "11th"],
    [12, "12th"],
    [13, "13th"],
    [21, "21st"],
    [22, "22nd"],
    [23, "23rd"],
    [31, "31st"],
  ])("writes day %i as %s", (day, text) => {
    expect(CARD_PAYMENT_COPY.dueDayOption({ day })).toBe(text);
  });
});

describe("CARD_PAYMENT_COPY.payment", () => {
  it("names the chosen account and the due day", () => {
    expect(
      CARD_PAYMENT_COPY.payment({ account: "Pursue Checking", dueDay: 15 }),
    ).toBe("Paid from Pursue Checking by the 15th of each month");
  });
});

describe("CARD_PAYMENT_COPY.primaryPayment", () => {
  it("names the Primary account after the concept", () => {
    expect(
      CARD_PAYMENT_COPY.primaryPayment({
        account: "Pursue Checking",
        dueDay: undefined,
      }),
    ).toBe("Paid from your Primary account (Pursue Checking)");
  });

  it("adds the due day after the Primary account", () => {
    expect(
      CARD_PAYMENT_COPY.primaryPayment({
        account: "Pursue Checking",
        dueDay: 2,
      }),
    ).toBe(
      "Paid from your Primary account (Pursue Checking) by the 2nd of each month",
    );
  });

  it("says the Primary account pays before Reconcile has picked one", () => {
    expect(
      CARD_PAYMENT_COPY.primaryPayment({
        account: undefined,
        dueDay: undefined,
      }),
    ).toBe("Paid from your Primary account");
  });
});

describe("CARD_PAYMENT_COPY.statementPayment", () => {
  it("names the card, what it owes and when", () => {
    expect(
      CARD_PAYMENT_COPY.statementPayment({
        amount: "$640.00",
        card: "Rewards Card",
        dueDay: 3,
      }),
    ).toBe("Pays Rewards Card $640.00 by the 3rd of each month");
  });
});

describe("CARD_PAYMENT_COPY.dueOnly", () => {
  it("gives the due day alone", () => {
    expect(CARD_PAYMENT_COPY.dueOnly({ dueDay: 22 })).toBe(
      "Due by the 22nd of each month",
    );
  });
});
