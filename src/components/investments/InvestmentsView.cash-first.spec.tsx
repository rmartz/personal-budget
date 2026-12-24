import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { POSTURE_CARD_COPY } from "@/components/investments/copy";
import {
  InvestmentsView,
  type InvestmentsViewProps,
} from "@/components/investments/InvestmentsView";
import { Posture } from "@/lib/firebase/schema/investments";
import {
  makeInvestmentAccount,
  makeInvestmentsSummary,
  makeLedgerMonthFigures,
  makeRecommendation,
  makeTradeBreakdown,
} from "@/lib/reconciliation/fixtures";
import type { TradeRule } from "@/lib/reconciliation/posture-recommendation";

afterEach(cleanup);

function renderWithRule(rule: TradeRule) {
  const props: InvestmentsViewProps = {
    accounts: [makeInvestmentAccount()],
    isLoading: false,
    ledgerFigures: [makeLedgerMonthFigures()],
    onAddHolding: vi.fn(),
    onRecordTrades: vi.fn(),
    onDeleteHolding: vi.fn(),
    onDeleteTrade: vi.fn(),
    onEditHolding: vi.fn(),
    onPostureChange: vi.fn(),
    onUpdateHoldingValue: vi.fn(),
    posture: Posture.Balanced,
    summary: makeInvestmentsSummary({
      recommendation: makeRecommendation({
        trade: makeTradeBreakdown({ cashGap: 900, rule }),
      }),
    }),
    tradesThisMonth: [],
  };
  render(<InvestmentsView {...props} />);
}

const note = () => screen.getByText(POSTURE_CARD_COPY.cashFirstNote);

describe("InvestmentsView — cash first (#1229)", () => {
  it("shows the Posture note collapsed when a cash shortfall set the trade", () => {
    renderWithRule("cashShortfall");
    expect(note().hidden).toBe(false);
  });

  it("keeps it collapsed when the Posture's own sale covers the shortfall", () => {
    renderWithRule("conservativeAhead");
    expect(note().hidden).toBe(true);
  });
});
