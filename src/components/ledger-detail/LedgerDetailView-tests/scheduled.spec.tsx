import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LEDGER_DETAIL_COPY } from "@/components/ledger-detail/copy";
import { LedgerDetailView } from "@/components/ledger-detail/LedgerDetailView";
import {
  baseProps,
  makeSimpleLedger,
  makeTransaction,
} from "@/components/ledger-detail/LedgerDetailView-tests/fixtures";

// Today is Dec 22; a $50 deposit is dated Dec 30, later this month.
const posted = { ...makeTransaction(), date: "2026-12-05" };
const scheduled = {
  ...makeTransaction(),
  id: "tx-scheduled",
  date: "2026-12-30",
  amount: 50,
  description: "Refund",
};

beforeEach(() => {
  vi.useFakeTimers({
    now: new Date("2026-12-22T18:00:00.000Z"),
    toFake: ["Date"],
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderView(postedThrough: string) {
  render(
    <LedgerDetailView
      {...baseProps}
      ledger={makeSimpleLedger({ cashBalance: 300 })}
      transactions={[posted, scheduled]}
      postedThrough={postedThrough}
      scheduledChange={50}
    />,
  );
}

const depositsThisMonth = () =>
  screen.getByText(LEDGER_DETAIL_COPY.monthDepositsLabel).parentElement
    ?.textContent;

describe("LedgerDetailView — scheduled transactions (#1157)", () => {
  it("leaves a scheduled deposit out of this month's figures", () => {
    renderView("2026-12-22");
    expect(depositsThisMonth()).toContain("$300.00");
  });

  it("counts it in this month's figures from its date", () => {
    renderView("2026-12-30");
    expect(depositsThisMonth()).toContain("$350.00");
  });

  it("shows what the scheduled deposit will add", () => {
    renderView("2026-12-22");
    expect(
      screen.getByText(
        LEDGER_DETAIL_COPY.scheduledChange({ amount: "+$50.00" }),
      ),
    ).toBeDefined();
  });

  it("lists the scheduled deposit as Scheduled", () => {
    renderView("2026-12-22");
    expect(screen.getAllByTestId("scheduled-badge")).toHaveLength(1);
  });
});
