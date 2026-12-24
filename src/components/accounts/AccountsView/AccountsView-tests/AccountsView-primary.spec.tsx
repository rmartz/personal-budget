import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  makeAccount,
  renderView,
} from "@/components/accounts/AccountsView/AccountsView-tests/render-view";
import { PRIMARY_ACCOUNT_DIALOG_COPY } from "@/components/accounts/PrimaryAccountDialog";
import { PRIMARY_ACCOUNT_LINE_COPY } from "@/components/accounts/PrimaryAccountLine";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

afterEach(cleanup);

const twoEveryday = [
  makeAccount({ id: "pursue", name: "Pursue Checking" }),
  makeAccount({ id: "thrift", name: "Thrift Checking" }),
];

describe("AccountsView — the Primary account (#1212)", () => {
  it("marks the Primary account's row", () => {
    renderView({
      accounts: twoEveryday,
      primary: { accountId: "thrift", inferred: true },
    });
    const thrift = screen.getByText("Thrift Checking").closest("li");
    expect(thrift?.textContent).toContain(PRIMARY_ACCOUNT_LINE_COPY.primary);
  });

  it("leaves the other rows unmarked", () => {
    renderView({
      accounts: twoEveryday,
      primary: { accountId: "thrift", inferred: true },
    });
    const pursue = screen.getByText("Pursue Checking").closest("li");
    expect(pursue?.textContent).not.toContain(
      PRIMARY_ACCOUNT_LINE_COPY.primary,
    );
  });

  it("shows nothing with only one Everyday account", () => {
    renderView({
      accounts: [
        makeAccount({ id: "pursue" }),
        makeAccount({ id: "alley", tier: ReconciliationAccountTier.Reserve }),
      ],
      primary: { accountId: "pursue", inferred: true },
    });
    expect(
      screen.queryByText(PRIMARY_ACCOUNT_LINE_COPY.primary, { exact: false }),
    ).toBeNull();
  });

  it("says Reconcile hasn't picked yet when it can't", () => {
    renderView({ accounts: twoEveryday });
    expect(
      screen.getByText(PRIMARY_ACCOUNT_LINE_COPY.notYetPicked),
    ).toBeDefined();
  });

  it("opens the dialog from Change", () => {
    renderView({
      accounts: twoEveryday,
      primary: { accountId: "pursue", inferred: false },
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: PRIMARY_ACCOUNT_LINE_COPY.changeAriaLabel,
      }),
    );
    expect(
      screen.getByRole("dialog", { name: PRIMARY_ACCOUNT_DIALOG_COPY.title }),
    ).toBeDefined();
  });
});
