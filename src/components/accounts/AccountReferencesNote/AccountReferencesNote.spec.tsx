import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  ACCOUNT_REFERENCES_NOTE_COPY as COPY,
  AccountReferencesNote,
} from "@/components/accounts/AccountReferencesNote";
import type { AccountReferences } from "@/lib/accounts/account-roles";

afterEach(cleanup);

function renderNote(references: Partial<AccountReferences>) {
  render(
    <AccountReferencesNote
      references={{ bills: [], cards: [], reserveCards: [], ...references }}
    />,
  );
}

const items = () =>
  screen.getAllByRole("listitem").map(({ textContent }) => textContent);

describe("AccountReferencesNote", () => {
  it("lists the Bills and cards that move to the Primary account", () => {
    renderNote({ bills: ["Rent"], cards: ["Rewards Card"] });
    expect(screen.getByText(COPY.payingIntro)).toBeDefined();
    expect(items()).toEqual(["Rent", "Rewards Card"]);
    expect(screen.queryByText(COPY.reserveIntro)).toBeNull();
  });

  it("says only that a Savings account's pending charges move", () => {
    renderNote({ reserveCards: ["Travel Card"] });
    expect(screen.getByText(COPY.reserveIntro)).toBeDefined();
    expect(items()).toEqual(["Travel Card"]);
    expect(screen.queryByText(COPY.payingIntro)).toBeNull();
  });

  it("leaves out a group with nothing in it", () => {
    renderNote({ bills: ["Rent"] });
    expect(screen.queryByText(COPY.cardsHeading)).toBeNull();
  });

  it("shows nothing when nothing names the account", () => {
    renderNote({});
    expect(screen.getByRole("note").textContent).toBe("");
  });

  it("says what may move while the list loads", () => {
    render(<AccountReferencesNote references={undefined} />);
    expect(screen.getByText(COPY.notLoaded)).toBeDefined();
  });
});
