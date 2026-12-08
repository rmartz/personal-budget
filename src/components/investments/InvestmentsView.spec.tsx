import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Posture } from "@/lib/firebase/schema/investments";

import {
  HOLDING_SPLIT_COPY,
  INVESTMENTS_VIEW_COPY,
  LEDGER_INVESTMENT_TABLE_COPY,
  RECOMMENDATION_CARD_COPY,
} from "./copy";
import { InvestmentsView, type InvestmentsViewProps } from "./InvestmentsView";
import {
  makeInvestmentAccount,
  makeInvestmentsSummary,
  makeLedgerInvestmentRow,
} from "./test-fixtures";

afterEach(cleanup);

function makeProps(
  overrides: Partial<InvestmentsViewProps> = {},
): InvestmentsViewProps {
  return {
    accounts: [makeInvestmentAccount()],
    isLoading: false,
    posture: Posture.Balanced,
    summary: makeInvestmentsSummary(),
    ...overrides,
  };
}

describe("InvestmentsView — header", () => {
  it("summarizes the total invested across ledgers", () => {
    render(
      <InvestmentsView
        {...makeProps({
          summary: makeInvestmentsSummary({
            totalInvested: 7250,
            ledgerRows: [
              makeLedgerInvestmentRow(),
              makeLedgerInvestmentRow({ ledgerId: "ledger-2" }),
            ],
          }),
        })}
      />,
    );
    expect(
      screen.getByText(INVESTMENTS_VIEW_COPY.titleSummary("$7,250.00", 2)),
    ).toBeDefined();
  });
});

describe("InvestmentsView — with data", () => {
  it("renders the recommendation", () => {
    render(<InvestmentsView {...makeProps()} />);
    expect(
      screen.getByText(RECOMMENDATION_CARD_COPY.buy("$330.00")),
    ).toBeDefined();
  });

  it("renders the holding split", () => {
    render(<InvestmentsView {...makeProps()} />);
    expect(screen.getByText(HOLDING_SPLIT_COPY.title)).toBeDefined();
  });

  it("renders the per-ledger table", () => {
    render(<InvestmentsView {...makeProps()} />);
    expect(screen.getByText(LEDGER_INVESTMENT_TABLE_COPY.title)).toBeDefined();
  });
});

describe("InvestmentsView — empty states", () => {
  it("explains that no investment accounts are set up", () => {
    render(<InvestmentsView {...makeProps({ accounts: [] })} />);
    expect(
      screen.getByText(INVESTMENTS_VIEW_COPY.noInvestmentAccounts),
    ).toBeDefined();
  });

  it("hides the recommendation without investment accounts", () => {
    render(<InvestmentsView {...makeProps({ accounts: [] })} />);
    expect(screen.queryByText(RECOMMENDATION_CARD_COPY.title)).toBeNull();
  });

  it("links to ledgers when there are none", () => {
    render(
      <InvestmentsView
        {...makeProps({
          summary: makeInvestmentsSummary({ ledgerRows: [] }),
        })}
      />,
    );
    const link = screen.getByText(INVESTMENTS_VIEW_COPY.noLedgers);
    expect(link.closest("a")?.getAttribute("href")).toBe("/ledgers");
  });

  it("does not mention accounts when only ledgers are missing", () => {
    render(
      <InvestmentsView
        {...makeProps({
          summary: makeInvestmentsSummary({ ledgerRows: [] }),
        })}
      />,
    );
    expect(
      screen.queryByText(INVESTMENTS_VIEW_COPY.noInvestmentAccounts),
    ).toBeNull();
  });
});

describe("InvestmentsView — loading state", () => {
  it("does not render the title when isLoading is true", () => {
    render(<InvestmentsView {...makeProps({ isLoading: true })} />);
    expect(screen.queryByText(INVESTMENTS_VIEW_COPY.title)).toBeNull();
  });

  it("renders skeleton placeholders when isLoading is true", () => {
    const { container } = render(
      <InvestmentsView {...makeProps({ isLoading: true })} />,
    );
    expect(container.querySelectorAll(".animate-pulse").length).toBeGreaterThan(
      0,
    );
  });
});
