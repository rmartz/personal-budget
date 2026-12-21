import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  AppShellNavView,
  deriveInitials,
} from "@/components/app-shell/AppShellNav/AppShellNav";
import { makeNavState } from "@/components/app-shell/AppShellNav/AppShellNav-tests/make-nav-state";
import { APP_SHELL_COPY } from "@/components/app-shell/copy";

afterEach(cleanup);

describe("AppShellNavView — desktop top nav", () => {
  it("links the brand to the dashboard in the desktop and mobile headers", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/reconcile">
        content
      </AppShellNavView>,
    );
    const hrefs = screen
      .getAllByRole("link", { name: APP_SHELL_COPY.brand })
      .map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(["/dashboard", "/dashboard"]);
  });

  it("renders a Reconcile link pointing to /reconcile", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/ledgers">
        content
      </AppShellNavView>,
    );
    const link = screen
      .getAllByRole("link", { name: APP_SHELL_COPY.linkReconcile })
      .find((el) => el.getAttribute("href") === "/reconcile");
    expect(link).toBeDefined();
  });

  it("renders a Ledgers link pointing to /ledgers", () => {
    render(
      <AppShellNavView
        pathname="/reconcile"
        nav={makeNavState({ hasAnnuities: false })}
      >
        content
      </AppShellNavView>,
    );
    const link = screen
      .getAllByRole("link", { name: APP_SHELL_COPY.linkLedgers })
      .find((el) => el.getAttribute("href") === "/ledgers");
    expect(link).toBeDefined();
  });

  it("renders a Goals link pointing to /goals", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/reconcile">
        content
      </AppShellNavView>,
    );
    const link = screen
      .getAllByRole("link", { name: APP_SHELL_COPY.linkGoals })
      .find((el) => el.getAttribute("href") === "/goals");
    expect(link).toBeDefined();
  });

  it("renders an Investments link pointing to /investments", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/reconcile">
        content
      </AppShellNavView>,
    );
    const link = screen
      .getAllByRole("link", { name: APP_SHELL_COPY.linkInvestments })
      .find((el) => el.getAttribute("href") === "/investments");
    expect(link).toBeDefined();
  });

  it("renders an Annuities link pointing to /annuities for someone with annuities", () => {
    render(
      <AppShellNavView
        pathname="/reconcile"
        nav={makeNavState({ hasAnnuities: true })}
      >
        content
      </AppShellNavView>,
    );
    const link = screen
      .getAllByRole("link", { name: APP_SHELL_COPY.linkAnnuities })
      .find((el) => el.getAttribute("href") === "/annuities");
    expect(link).toBeDefined();
  });

  it("leaves Annuities out for someone with none", () => {
    render(
      <AppShellNavView
        nav={makeNavState({ hasAnnuities: false })}
        pathname="/reconcile"
      >
        content
      </AppShellNavView>,
    );
    expect(
      screen.queryByRole("link", { name: APP_SHELL_COPY.linkAnnuities }),
    ).toBeNull();
  });

  it("renders an Accounts link pointing to /accounts", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/reconcile">
        content
      </AppShellNavView>,
    );
    const link = screen
      .getAllByRole("link", { name: APP_SHELL_COPY.linkAccounts })
      .find((el) => el.getAttribute("href") === "/accounts");
    expect(link).toBeDefined();
  });

  it("renders an Expenses link pointing to /expenses", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/reconcile">
        content
      </AppShellNavView>,
    );
    const link = screen
      .getAllByRole("link", { name: APP_SHELL_COPY.linkExpenses })
      .find((el) => el.getAttribute("href") === "/expenses");
    expect(link).toBeDefined();
  });
});

describe("AppShellNavView — active-route styling", () => {
  it("marks the Ledgers desktop link as active when pathname is /ledgers", () => {
    render(
      <AppShellNavView
        pathname="/ledgers"
        nav={makeNavState({ hasAnnuities: false })}
      >
        content
      </AppShellNavView>,
    );
    const ledgersLinks = screen
      .getAllByRole("link", { name: APP_SHELL_COPY.linkLedgers })
      .filter((el) => el.getAttribute("href") === "/ledgers");
    const active = ledgersLinks.find(
      (el) => el.getAttribute("aria-current") === "page",
    );
    expect(active).toBeDefined();
  });

  it("marks the Ledgers desktop link as active for nested paths like /ledgers/abc123", () => {
    render(
      <AppShellNavView
        pathname="/ledgers/abc123"
        nav={makeNavState({ hasAnnuities: false })}
      >
        content
      </AppShellNavView>,
    );
    const ledgersLinks = screen
      .getAllByRole("link", { name: APP_SHELL_COPY.linkLedgers })
      .filter((el) => el.getAttribute("href") === "/ledgers");
    const active = ledgersLinks.find(
      (el) => el.getAttribute("aria-current") === "page",
    );
    expect(active).toBeDefined();
  });

  it("does not mark the Reconcile link as active when pathname is /ledgers", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/ledgers">
        content
      </AppShellNavView>,
    );
    const reconcile = screen
      .getAllByRole("link", { name: APP_SHELL_COPY.linkReconcile })
      .find((el) => el.getAttribute("href") === "/reconcile");
    expect(reconcile?.getAttribute("aria-current")).not.toBe("page");
  });
});

describe("deriveInitials", () => {
  it("extracts first and last initials from a two-part display name", () => {
    expect(deriveInitials("Reed Martz", null)).toBe("RM");
  });

  it("extracts a single initial from a one-word display name", () => {
    expect(deriveInitials("Reed", null)).toBe("R");
  });

  it("returns undefined for a whitespace-only display name", () => {
    expect(deriveInitials("  ", null)).toBeUndefined();
  });

  it("falls back to the first letter of email when displayName is null", () => {
    expect(deriveInitials(null, "reed@example.com")).toBe("R");
  });

  it("returns undefined when both displayName and email are null", () => {
    expect(deriveInitials(null, null)).toBeUndefined();
  });
});

describe("AppShellNavView — children render", () => {
  it("renders the child content inside the shell", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/reconcile">
        <p data-testid="shell-child">hello shell</p>
      </AppShellNavView>,
    );
    expect(screen.getByTestId("shell-child").textContent).toBe("hello shell");
  });
});
