import { describe, expect, it } from "vitest";

import { AMOUNT_RULES } from "@/lib/goal-ledger-funding-tests/amount-rules";
import { CAP_RULES } from "@/lib/goal-ledger-funding-tests/amount-rules-caps";
import { DEPOSIT_RULES } from "@/lib/goal-ledger-funding-tests/amount-rules-deposits";
import { LOWERED_RULES } from "@/lib/goal-ledger-funding-tests/amount-rules-lowered";
import { MOVE_RULES } from "@/lib/goal-ledger-funding-tests/amount-rules-moves";
import {
  randomHistory,
  REPEATS,
} from "@/lib/goal-ledger-funding-tests/random-histories";

const HISTORIES = 25;
// Each rule replays a ledger several hundred times.
const TIMEOUT_MS = 30_000;

describe("computeLedgerGoalFunding — random histories (#1376)", () => {
  describe.each(REPEATS)("of a Budget that repeats %s", (repeat) => {
    it.each(
      Object.entries({
        ...AMOUNT_RULES,
        ...CAP_RULES,
        ...DEPOSIT_RULES,
        ...LOWERED_RULES,
        ...MOVE_RULES,
      }),
    )(
      "%s",
      (_, rule) => {
        const broken = Array.from({ length: HISTORIES }, (__, index) =>
          randomHistory(repeat, index + 1),
        ).flatMap((history) => {
          const why = rule(history);
          return why === undefined ? [] : [{ history, why }];
        });
        expect(broken).toEqual([]);
      },
      TIMEOUT_MS,
    );
  });
});
