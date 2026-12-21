import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AppShellNavView } from "@/components/app-shell/AppShellNav/AppShellNav";
import { makeNavState } from "@/components/app-shell/AppShellNav/AppShellNav-tests/make-nav-state";
import { APP_SHELL_COPY } from "@/components/app-shell/copy";

afterEach(cleanup);

describe("AppShellNavView — mobile bottom tab bar", () => {
  it("renders the mobile nav with the correct aria-label from copy", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/reconcile">
        content
      </AppShellNavView>,
    );
    const nav = screen.getByRole("navigation", {
      name: APP_SHELL_COPY.mobileNavLabel,
    });
    expect(nav).toBeDefined();
  });

  it("renders a mobile Reconcile tab link pointing to /reconcile", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/ledgers">
        content
      </AppShellNavView>,
    );
    const tabs = screen
      .getAllByRole("link", { name: APP_SHELL_COPY.linkReconcile })
      .filter((el) => el.getAttribute("href") === "/reconcile");
    // Both desktop and mobile render a Reconcile link, so we expect at least 2
    expect(tabs.length).toBeGreaterThanOrEqual(2);
  });

  it("renders an Invest mobile tab pointing to /investments", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/reconcile">
        content
      </AppShellNavView>,
    );
    const tab = screen
      .getAllByRole("link", { name: APP_SHELL_COPY.linkInvest })
      .find((el) => el.getAttribute("href") === "/investments");
    expect(tab).toBeDefined();
  });

  it("renders a More mobile tab as a button (not a link)", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/reconcile">
        content
      </AppShellNavView>,
    );
    const moreBtn = screen.getByRole("button", {
      name: APP_SHELL_COPY.moreLabel,
    });
    expect(moreBtn).toBeDefined();
  });
});

describe("AppShellNavView — More overflow", () => {
  it("does not expose a dialog before the More button is clicked", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/reconcile">
        content
      </AppShellNavView>,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("exposes an Annuities link inside the More overflow once opened", () => {
    render(
      <AppShellNavView
        pathname="/reconcile"
        nav={makeNavState({ hasAnnuities: true })}
      >
        content
      </AppShellNavView>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: APP_SHELL_COPY.moreLabel }),
    );
    const dialog = screen.getByRole("dialog");
    const annuitiesLink = within(dialog)
      .getAllByRole("link", { name: APP_SHELL_COPY.linkAnnuities })
      .find((el) => el.getAttribute("href") === "/annuities");
    expect(annuitiesLink).toBeDefined();
  });

  it("leaves Annuities out of the More overflow for someone with none", () => {
    render(
      <AppShellNavView
        nav={makeNavState({ hasAnnuities: false })}
        pathname="/reconcile"
      >
        content
      </AppShellNavView>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: APP_SHELL_COPY.moreLabel }),
    );
    expect(
      within(screen.getByRole("dialog")).queryByRole("link", {
        name: APP_SHELL_COPY.linkAnnuities,
      }),
    ).toBeNull();
  });

  it("exposes an Accounts link inside the More overflow once opened", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/reconcile">
        content
      </AppShellNavView>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: APP_SHELL_COPY.moreLabel }),
    );
    const dialog = screen.getByRole("dialog");
    const accountsLink = within(dialog)
      .getAllByRole("link", { name: APP_SHELL_COPY.linkAccounts })
      .find((el) => el.getAttribute("href") === "/accounts");
    expect(accountsLink).toBeDefined();
  });

  it("exposes an Expenses link inside the More overflow once opened", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/reconcile">
        content
      </AppShellNavView>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: APP_SHELL_COPY.moreLabel }),
    );
    const dialog = screen.getByRole("dialog");
    const expensesLink = within(dialog)
      .getAllByRole("link", { name: APP_SHELL_COPY.linkExpenses })
      .find((el) => el.getAttribute("href") === "/expenses");
    expect(expensesLink).toBeDefined();
  });

  it("renders the overflow title when opened", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/reconcile">
        content
      </AppShellNavView>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: APP_SHELL_COPY.moreLabel }),
    );
    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getAllByText(APP_SHELL_COPY.moreOverflowTitle).length,
    ).toBeGreaterThan(0);
  });
});

describe("AppShellNavView — More tab active-route styling", () => {
  it("marks the More button as active when pathname is an overflow destination like /accounts", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/accounts">
        content
      </AppShellNavView>,
    );
    const moreBtn = screen.getByRole("button", {
      name: APP_SHELL_COPY.moreLabel,
    });
    expect(moreBtn.getAttribute("aria-current")).toBe("page");
  });

  it("marks the More button as active for nested paths under an overflow destination like /accounts/savings", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/accounts/savings">
        content
      </AppShellNavView>,
    );
    const moreBtn = screen.getByRole("button", {
      name: APP_SHELL_COPY.moreLabel,
    });
    expect(moreBtn.getAttribute("aria-current")).toBe("page");
  });

  it("does not mark the More button as active when pathname is a primary tab like /reconcile", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/reconcile">
        content
      </AppShellNavView>,
    );
    const moreBtn = screen.getByRole("button", {
      name: APP_SHELL_COPY.moreLabel,
    });
    expect(moreBtn.getAttribute("aria-current")).not.toBe("page");
  });
});
