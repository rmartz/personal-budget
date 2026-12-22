import { describe, expect, it } from "vitest";

import { LEDGERS_PAGE_COPY } from "@/components/ledgers/copy";

describe("LEDGERS_PAGE_COPY.ledgerCount", () => {
  it("counts one ledger in the singular", () => {
    expect(LEDGERS_PAGE_COPY.ledgerCount({ count: 1 })).toBe("1 ledger");
  });

  it("counts several ledgers in the plural", () => {
    expect(LEDGERS_PAGE_COPY.ledgerCount({ count: 3 })).toBe("3 ledgers");
  });
});
