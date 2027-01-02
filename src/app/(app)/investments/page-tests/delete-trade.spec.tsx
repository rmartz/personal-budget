import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import InvestmentsPage from "@/app/(app)/investments/page";
import { DELETE_HISTORY_ENTRY_DIALOG_COPY as DIALOG_COPY } from "@/components/investments/DeleteHistoryEntryDialog";
import { TRADES_THIS_MONTH_CARD_COPY as CARD_COPY } from "@/components/investments/TradesThisMonthCard";
import { useStoredReconciliation } from "@/hooks/use-stored-reconciliation";
import { todayCalendarDay } from "@/lib/calendar-day";
import { formatCalendarDay } from "@/lib/dates";
import { makeInvestmentTrade } from "@/lib/investment-trades/fixtures";
import {
  makeInvestmentAccount,
  makeInvestmentsSummaryData,
  makeReconciliation,
} from "@/lib/reconciliation/fixtures";
import * as summaryService from "@/services/investments-summary";

const { deleteTrade, trades } = vi.hoisted(() => ({
  deleteTrade: vi.fn(),
  trades: [] as unknown[],
}));

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ loading: false, user: { uid: "uid-1" } }),
}));
vi.mock("@/services/investment-accounts");
vi.mock("@/services/investments-summary");
vi.mock("@/hooks/use-stored-reconciliation");
vi.mock("@/hooks/use-investment-trades", () => ({
  useInvestmentTrades: () => ({ isLoading: false, trades }),
}));
vi.mock("@/hooks/use-record-investment-trades", () => ({
  useRecordInvestmentTrades: () => ({ deleteTrade, recordTrades: vi.fn() }),
}));
vi.mock("@/hooks/use-reconciliation-accounts", () => ({
  useReconciliationAccounts: () => ({ loadedAccounts: [] }),
}));

const sale = makeInvestmentTrade({
  amount: 480,
  date: todayCalendarDay(),
  holdingId: "bonds",
  id: "trade-9",
  kind: "sell",
});

beforeEach(() => {
  vi.resetAllMocks();
  trades.splice(0, trades.length, sale);
  deleteTrade.mockResolvedValue(undefined);
  vi.mocked(useStoredReconciliation).mockReturnValue({
    data: makeReconciliation({ holdingBalances: { bonds: 4000 } }),
    error: undefined,
    isLoading: false,
  });
  vi.mocked(summaryService.getInvestmentsSummary).mockResolvedValue(
    makeInvestmentsSummaryData({
      accounts: [makeInvestmentAccount({ id: "bonds", name: "Bonds" })],
      ledgerFigures: [],
    }),
  );
});

afterEach(cleanup);

async function askToDeleteTheSale() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <InvestmentsPage />
    </QueryClientProvider>,
  );
  fireEvent.click(
    await screen.findByRole("button", {
      name: CARD_COPY.deleteLabel({
        trade: CARD_COPY.sold({ holding: "Bonds" }),
      }),
    }),
  );
}

describe("InvestmentsPage — deleting a trade", () => {
  it("asks first, naming the trade", async () => {
    await askToDeleteTheSale();
    expect(
      screen.getByText(
        DIALOG_COPY.saleMessage({
          amount: "$480.00",
          date: formatCalendarDay(sale.date),
          holding: "Bonds",
        }),
      ),
    ).toBeDefined();
  });

  it("deletes nothing until confirmed", async () => {
    await askToDeleteTheSale();
    expect(deleteTrade).not.toHaveBeenCalled();
  });

  it("deletes the trade once confirmed", async () => {
    await askToDeleteTheSale();
    fireEvent.click(
      screen.getByRole("button", { name: DIALOG_COPY.confirmButton }),
    );
    await waitFor(() => {
      expect(deleteTrade).toHaveBeenCalledExactlyOnceWith("trade-9");
    });
  });
});
