import { describe, expect, it } from "vitest";

import { availableCardId } from "@/lib/credit-cards/available-cards";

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
