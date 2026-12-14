import { describe, expect, it } from "vitest";

import {
  keepAmountEdits,
  keepEdit,
  keepGroupedAmountEdits,
} from "./keep-edits";

describe("keepEdit", () => {
  it("keeps an edited value", () => {
    expect(keepEdit<number>(3, 1, 2)).toBe(3);
  });

  it("takes the saved value when it wasn't edited", () => {
    expect(keepEdit<number>(1, 1, 2)).toBe(2);
  });
});

describe("keepAmountEdits", () => {
  it.each([
    ["keeps an edited amount", { a: 3 }, { a: 1 }, { a: 2 }, { a: 3 }],
    ["takes a newer saved amount", { a: 1 }, { a: 1 }, { a: 2 }, { a: 2 }],
    ["adds an amount saved elsewhere", {}, {}, { a: 2 }, { a: 2 }],
    ["keeps an amount added here", { a: 3 }, {}, {}, { a: 3 }],
    [
      "keeps an amount cleared here",
      { a: undefined },
      { a: 1 },
      { a: 2 },
      { a: undefined },
    ],
    [
      "clears an amount cleared elsewhere",
      { a: 1 },
      { a: 1 },
      {},
      { a: undefined },
    ],
    [
      "treats a missing copy as blank",
      { a: 3 },
      undefined,
      undefined,
      { a: 3 },
    ],
  ])("%s", (_name, entries, startedFrom, saved, expected) => {
    expect(keepAmountEdits(entries, startedFrom, saved)).toEqual(expected);
  });
});

describe("keepGroupedAmountEdits", () => {
  it("merges each amount in a group", () => {
    expect(
      keepGroupedAmountEdits(
        { visa: { statementBalance: 9, totalBalance: 2 } },
        { visa: { statementBalance: 1, totalBalance: 2 } },
        { visa: { statementBalance: 1, totalBalance: 5 } },
      ),
    ).toEqual({ visa: { statementBalance: 9, totalBalance: 5 } });
  });

  it("adds a group saved elsewhere", () => {
    expect(
      keepGroupedAmountEdits({}, {}, { visa: { totalBalance: 5 } }),
    ).toEqual({ visa: { totalBalance: 5 } });
  });
});
