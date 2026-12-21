import { describe, expect, it } from "vitest";

import {
  ADD_DEPOSIT_DIALOG_COPY as COPY,
  type DepositGoalOption,
} from "@/components/ledgers/AddDepositDialog";
import { depositOverflowNote } from "@/components/ledgers/AddDepositDialog/AddDepositDialog";

const italy: DepositGoalOption = {
  id: "italy",
  name: "Italy",
  kind: "goal",
  leftToFund: 100,
};

describe("depositOverflowNote", () => {
  it("names what the goal needs and where the rest goes", () => {
    expect(depositOverflowNote(italy, 500)).toBe(
      COPY.overflowNote("Italy", "$100.00", "$400.00"),
    );
  });

  it("sends all of it on when the goal is fully funded", () => {
    expect(depositOverflowNote({ ...italy, leftToFund: 0 }, 250)).toBe(
      COPY.fullyFundedNote("Italy", "$250.00"),
    );
  });

  it("says nothing for a deposit the goal takes whole", () => {
    expect(depositOverflowNote(italy, 100)).toBeUndefined();
  });

  it("says nothing for a deposit for all goals", () => {
    expect(depositOverflowNote(undefined, 500)).toBeUndefined();
  });

  it("says nothing before an amount is entered", () => {
    expect(depositOverflowNote(italy, Number.NaN)).toBeUndefined();
  });
});
