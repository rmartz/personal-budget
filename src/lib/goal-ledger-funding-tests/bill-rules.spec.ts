import { describe, expect, it } from "vitest";

import { BILL_RULES } from "@/lib/goal-ledger-funding-tests/bill-rules";
import { PAYMENT_RULES } from "@/lib/goal-ledger-funding-tests/payment-rules";
import {
  BILL_REPEATS,
  randomBillHistory,
} from "@/lib/goal-ledger-funding-tests/random-bills";

const HISTORIES = 60;
// Each rule replays a ledger a few hundred times.
const TIMEOUT_MS = 30_000;

describe("computeLedgerGoalFunding — random Bill histories (#1376)", () => {
  describe.each(BILL_REPEATS)("of a Bill that repeats in %s", (repeats) => {
    it.each(Object.entries({ ...BILL_RULES, ...PAYMENT_RULES }))(
      "%s",
      (_, rule) => {
        const broken = Array.from({ length: HISTORIES }, (__, index) =>
          randomBillHistory(repeats, index + 1),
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
