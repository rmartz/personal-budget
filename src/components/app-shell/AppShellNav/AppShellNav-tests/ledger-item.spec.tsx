import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AppShellNavView } from "@/components/app-shell/AppShellNav/AppShellNav";
import { makeNavState } from "@/components/app-shell/AppShellNav/AppShellNav-tests/make-nav-state";
import { APP_SHELL_COPY } from "@/components/app-shell/copy";

afterEach(cleanup);

function renderNav(pathname: string) {
  render(
    <AppShellNavView pathname={pathname} nav={makeNavState()}>
      content
    </AppShellNavView>,
  );
}

function ledgersLinks() {
  return screen.getAllByRole("link", { name: APP_SHELL_COPY.linkLedgers });
}

describe("AppShellNavView — the Ledgers item", () => {
  it("opens the Ledgers list, on desktop and mobile", () => {
    renderNav("/reconcile");
    expect(ledgersLinks().map((link) => link.getAttribute("href"))).toEqual([
      "/ledgers",
      "/ledgers",
    ]);
  });

  it("is the only link into the Ledgers pages", () => {
    renderNav("/reconcile");
    const intoLedgers = screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("href")?.startsWith("/ledgers"));
    expect(intoLedgers.map((link) => link.textContent)).toEqual([
      APP_SHELL_COPY.linkLedgers,
      APP_SHELL_COPY.linkLedgers,
    ]);
  });

  it("is the current page on a Ledger's page", () => {
    renderNav("/ledgers/ledger-77");
    expect(
      ledgersLinks().map((link) => link.getAttribute("aria-current")),
    ).toEqual(["page", "page"]);
  });

  it("isn't the current page elsewhere", () => {
    renderNav("/goals");
    expect(
      ledgersLinks().map((link) => link.getAttribute("aria-current")),
    ).toEqual([null, null]);
  });
});
