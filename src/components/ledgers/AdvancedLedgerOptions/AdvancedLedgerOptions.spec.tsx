import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ADVANCED_LEDGER_OPTIONS_COPY,
  AdvancedLedgerOptions,
} from "@/components/ledgers/AdvancedLedgerOptions";

afterEach(cleanup);

describe("AdvancedLedgerOptions", () => {
  it("starts collapsed", () => {
    render(<AdvancedLedgerOptions onNewLedger={vi.fn()} />);
    const section = screen
      .getByText(ADVANCED_LEDGER_OPTIONS_COPY.title)
      .closest("details");
    expect(section?.open).toBe(false);
  });

  it("calls onNewLedger from the create button", () => {
    const onNewLedger = vi.fn();
    render(<AdvancedLedgerOptions onNewLedger={onNewLedger} />);
    fireEvent.click(
      screen.getByText(ADVANCED_LEDGER_OPTIONS_COPY.newLedgerButton),
    );
    expect(onNewLedger).toHaveBeenCalledOnce();
  });
});
