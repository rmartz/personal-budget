import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  ACCOUNT_REFERENCES_NOTE_COPY as COPY,
  AccountReferencesNote,
} from "@/components/accounts/AccountReferencesNote";

afterEach(cleanup);

const references = { bills: ["Rent"], cards: ["Rewards Card"] };

describe("AccountReferencesNote", () => {
  it.each([
    ["delete", COPY.deleteIntro],
    ["tierChange", COPY.tierChangeIntro],
  ] as const)("introduces the list for a %s", (change, intro) => {
    render(<AccountReferencesNote change={change} references={references} />);
    expect(screen.getByText(intro)).toBeDefined();
  });

  it("lists the Bills and cards", () => {
    render(<AccountReferencesNote change="delete" references={references} />);
    expect(
      screen.getAllByRole("listitem").map(({ textContent }) => textContent),
    ).toEqual(["Rent", "Rewards Card"]);
  });

  it("leaves out a group with nothing in it", () => {
    render(
      <AccountReferencesNote
        change="delete"
        references={{ bills: ["Rent"], cards: [] }}
      />,
    );
    expect(screen.queryByText(COPY.cardsHeading)).toBeNull();
  });

  it("shows nothing when nothing names the account", () => {
    render(
      <AccountReferencesNote
        change="delete"
        references={{ bills: [], cards: [] }}
      />,
    );
    expect(screen.getByRole("note").textContent).toBe("");
  });

  it.each([
    ["delete", COPY.deleteNotLoaded],
    ["tierChange", COPY.tierChangeNotLoaded],
  ] as const)(
    "says what a %s clears while the list loads",
    (change, notLoaded) => {
      render(<AccountReferencesNote change={change} references={undefined} />);
      expect(screen.getByText(notLoaded)).toBeDefined();
    },
  );
});
