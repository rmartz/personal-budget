import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/data/credit-cards", () => ({
  listCreditCards: vi.fn(() => Promise.resolve([])),
}));
vi.mock("@/server/data/savings-goals", () => ({
  listAllSavingsGoals: vi.fn(() => Promise.resolve([])),
}));
vi.mock("@/server/data/ledgers", () => ({ listLedgerRecords: vi.fn() }));
vi.mock("@/server/data/transactions", () => ({ listAllTransactions: vi.fn() }));

import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import { monthBounds } from "@/lib/reconciliation/ledger-month-figures";
import { getMonthLedgerFigures } from "@/server/data/ledger-figures";
import { listLedgerRecords } from "@/server/data/ledgers";
import { listAllTransactions } from "@/server/data/transactions";

const DECEMBER = monthBounds("2026-12")!;
const TODAY = "2026-12-22";

function makeDeposit(ledgerId: string, amount: number) {
  return {
    id: `tx-${ledgerId}`,
    ledgerId,
    type: BudgetLedgerTransactionType.Deposit,
    date: "2026-12-05",
    amount,
    description: "deposit",
    createdAt: new Date("2026-01-01T12:00:00.000Z"),
    order: "V",
  };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("getMonthLedgerFigures", () => {
  it("reads the caller's ledger records once", async () => {
    vi.mocked(listLedgerRecords).mockResolvedValue([]);
    vi.mocked(listAllTransactions).mockResolvedValue([]);
    await getMonthLedgerFigures("uid-1", DECEMBER, TODAY);
    expect(vi.mocked(listLedgerRecords).mock.calls).toEqual([["uid-1"]]);
  });

  it("reads all the caller's transactions in one call", async () => {
    vi.mocked(listLedgerRecords).mockResolvedValue([]);
    vi.mocked(listAllTransactions).mockResolvedValue([]);
    await getMonthLedgerFigures("uid-1", DECEMBER, TODAY);
    expect(vi.mocked(listAllTransactions).mock.calls).toEqual([["uid-1"]]);
  });

  it("returns an empty list when no ledger can be read", async () => {
    vi.mocked(listLedgerRecords).mockResolvedValue([]);
    vi.mocked(listAllTransactions).mockResolvedValue([makeDeposit("a", 50)]);
    expect(
      (await getMonthLedgerFigures("uid-1", DECEMBER, TODAY)).ledgers,
    ).toEqual([]);
  });

  it("returns an empty list while no ledger has been used", async () => {
    vi.mocked(listLedgerRecords).mockResolvedValue([
      { id: "a", name: "Primary", cashCap: undefined },
    ]);
    vi.mocked(listAllTransactions).mockResolvedValue([]);
    expect(
      (await getMonthLedgerFigures("uid-1", DECEMBER, TODAY)).ledgers,
    ).toEqual([]);
  });

  it("returns an empty list for a month before the ledgers were used", async () => {
    vi.mocked(listLedgerRecords).mockResolvedValue([
      { id: "a", name: "Primary", cashCap: undefined },
    ]);
    vi.mocked(listAllTransactions).mockResolvedValue([makeDeposit("a", 50)]);
    expect(
      (await getMonthLedgerFigures("uid-1", monthBounds("2026-11")!, TODAY))
        .ledgers,
    ).toEqual([]);
  });

  it("keeps ledgers that were spent down to zero", async () => {
    vi.mocked(listLedgerRecords).mockResolvedValue([
      { id: "a", name: "Primary", cashCap: undefined },
    ]);
    vi.mocked(listAllTransactions).mockResolvedValue([
      makeDeposit("a", 50),
      {
        ...makeDeposit("a", 50),
        id: "tx-spent",
        type: BudgetLedgerTransactionType.Expense,
      },
    ]);
    const { ledgers: figures } = await getMonthLedgerFigures(
      "uid-1",
      DECEMBER,
      TODAY,
    );
    expect(figures.map((f) => f.ledgerId)).toEqual(["a"]);
  });

  it("counts the current month's transactions only up to the day given (#1157)", async () => {
    vi.mocked(listLedgerRecords).mockResolvedValue([
      { id: "a", name: "Primary", cashCap: undefined },
    ]);
    vi.mocked(listAllTransactions).mockResolvedValue([
      makeDeposit("a", 50),
      { ...makeDeposit("a", 30), id: "tx-later", date: "2026-12-30" },
    ]);
    const { ledgers: figures } = await getMonthLedgerFigures(
      "uid-1",
      DECEMBER,
      TODAY,
    );
    expect(figures.map((f) => f.cashBalance)).toEqual([50]);
  });

  it("gives each ledger figures from only its own transactions", async () => {
    vi.mocked(listLedgerRecords).mockResolvedValue([
      { id: "a", name: "Primary", cashCap: 100 },
      { id: "b", name: "Travel", cashCap: 100 },
    ]);
    vi.mocked(listAllTransactions).mockResolvedValue([
      makeDeposit("a", 150),
      makeDeposit("b", 400),
    ]);
    const { ledgers: figures } = await getMonthLedgerFigures(
      "uid-1",
      DECEMBER,
      TODAY,
    );
    expect(figures.map((f) => [f.ledgerId, f.monthlyInvestmentTarget])).toEqual(
      [
        ["a", 50],
        ["b", 300],
      ],
    );
  });

  it("returns each Bill payment beside the figures that already count it as paid (#1291)", async () => {
    vi.mocked(listLedgerRecords).mockResolvedValue([
      { id: "a", name: "Primary", cashCap: undefined },
    ]);
    const payment = {
      ...makeDeposit("a", 30),
      billDueOn: "2026-12-30",
      date: "2026-12-30",
      goalId: "rent",
      id: "rent_2026-12-30",
      type: BudgetLedgerTransactionType.Expense,
    };
    vi.mocked(listAllTransactions).mockResolvedValue([
      makeDeposit("a", 50),
      payment,
    ]);
    const onDay = async (today: string) => {
      const { billPayments, ledgers } = await getMonthLedgerFigures(
        "uid-1",
        DECEMBER,
        today,
      );
      return [ledgers[0]?.cashBalance, billPayments.map(({ id }) => id)];
    };
    expect([await onDay(TODAY), await onDay("2026-12-30")]).toEqual([
      [20, ["rent_2026-12-30"]],
      [20, ["rent_2026-12-30"]],
    ]);
  });
});
