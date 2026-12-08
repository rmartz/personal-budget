import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./ledgers", () => ({ listLedgers: vi.fn() }));
vi.mock("./transactions", () => ({ listAllTransactions: vi.fn() }));

import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import { monthBounds } from "@/lib/reconciliation/ledger-month-figures";

import { listLedgerMonthFigures } from "./ledger-figures";
import { listLedgers } from "./ledgers";
import { listAllTransactions } from "./transactions";

const DECEMBER = monthBounds("2026-12")!;

function makeDeposit(ledgerId: string, amount: number) {
  return {
    id: `tx-${ledgerId}`,
    ledgerId,
    type: BudgetLedgerTransactionType.Deposit,
    date: new Date("2026-12-05T00:00:00.000Z"),
    amount,
    description: "deposit",
  };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("listLedgerMonthFigures", () => {
  it("reads the caller's ledgers and transactions", async () => {
    vi.mocked(listLedgers).mockResolvedValue([]);
    vi.mocked(listAllTransactions).mockResolvedValue([]);
    await listLedgerMonthFigures("uid-1", DECEMBER);
    expect(vi.mocked(listAllTransactions).mock.calls).toEqual([["uid-1"]]);
  });

  it("returns an empty list when the user has no ledgers", async () => {
    vi.mocked(listLedgers).mockResolvedValue([]);
    vi.mocked(listAllTransactions).mockResolvedValue([makeDeposit("a", 50)]);
    expect(await listLedgerMonthFigures("uid-1", DECEMBER)).toEqual([]);
  });

  it("gives each ledger figures from only its own transactions", async () => {
    vi.mocked(listLedgers).mockResolvedValue([
      { id: "a", name: "Primary", cashCap: 100 },
      { id: "b", name: "Travel", cashCap: 100 },
    ]);
    vi.mocked(listAllTransactions).mockResolvedValue([
      makeDeposit("a", 150),
      makeDeposit("b", 400),
    ]);
    const figures = await listLedgerMonthFigures("uid-1", DECEMBER);
    expect(figures.map((f) => [f.ledgerId, f.monthlyInvestmentTarget])).toEqual(
      [
        ["a", 50],
        ["b", 300],
      ],
    );
  });
});
