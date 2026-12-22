import { describe, expect, it } from "vitest";

import {
  availableCardId,
  unlinkMissingCards,
} from "@/lib/credit-cards/available-cards";

const cards = [{ id: "rewards", name: "Rewards Card" }];

describe("availableCardId", () => {
  it.each([
    ["keeps a card that exists", "rewards", cards, "rewards"],
    ["drops a card that doesn't exist", "gone", cards, undefined],
    ["keeps any card until the cards load", "gone", undefined, "gone"],
    ["leaves no card as no card", undefined, cards, undefined],
  ])("%s", (_name, cardId, loaded, expected) => {
    expect(availableCardId(cardId, loaded)).toBe(expected);
  });
});

describe("unlinkMissingCards", () => {
  const gym = {
    cardId: "gone",
    id: "e1",
    name: "Gym",
    typicalAmount: 40,
  };

  it("counts an expense charged to a missing card toward Short-term", () => {
    expect(unlinkMissingCards([gym], cards)).toEqual([
      {
        ...gym,
        cardId: undefined,
      },
    ]);
  });

  it("leaves an expense with no card as it is", () => {
    const noCard = { ...gym, cardId: undefined };
    expect(unlinkMissingCards([noCard], cards)[0]).toBe(noCard);
  });
});
