import { describe, expect, it } from "vitest";

import { BILL_DIALOG_COPY } from "@/components/bills/BillDialog";

type SummaryParts = Parameters<typeof BILL_DIALOG_COPY.advancedSummary>[0];

const nothing: SummaryParts = {
  due: undefined,
  monthEndDay: undefined,
  paidFrom: undefined,
  setAside: undefined,
};

describe("BILL_DIALOG_COPY.advancedSummary", () => {
  it.each<[string, Partial<SummaryParts>, string]>([
    ["nothing", {}, ""],
    ["a due day", { due: "Feb 1" }, "Due Feb 1"],
    [
      "a due day a shorter month moved",
      { due: "Feb 28", monthEndDay: { day: 31, kind: "kept" } },
      "Due Feb 28 (normally the 31st)",
    ],
    [
      "a due day moved for good",
      { due: "Feb 28", monthEndDay: { day: 28, from: 31, kind: "moved" } },
      "Due Feb 28 (the 28th from now on instead of the 31st)",
    ],
    [
      "every part",
      { due: "Feb 1", paidFrom: "Paid from Checking", setAside: "$50.00" },
      "Due Feb 1 · $50.00 set aside · Paid from Checking",
    ],
  ])("says %s", (_name, parts, expected) => {
    expect(BILL_DIALOG_COPY.advancedSummary({ ...nothing, ...parts })).toBe(
      expected,
    );
  });
});
