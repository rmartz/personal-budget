import { describe, expect, it } from "vitest";

import {
  DEFAULT_GOALS_TAB,
  GOALS_LEDGER_PARAM,
  GOALS_TAB_PARAM,
  goalsHref,
  parseGoalsTab,
  withGoalsTab,
} from "@/components/goals/goals-href";

describe("goalsHref", () => {
  it("links to every goal without a ledger", () => {
    expect(goalsHref()).toBe("/goals");
  });

  it("puts the ledger in the parameter the Goals page reads", () => {
    const url = new URL(goalsHref("rainy day/2"), "https://example.test");
    expect(url.searchParams.get(GOALS_LEDGER_PARAM)).toBe("rainy day/2");
  });
});

describe("goalsHref — tab", () => {
  it("leaves the default tab out of the URL", () => {
    expect(goalsHref(undefined, "open")).toBe("/goals");
  });

  it("names Completed Goals in the tab parameter", () => {
    const url = new URL(goalsHref(undefined, "completed"), "https://x.test");
    expect(url.searchParams.get(GOALS_TAB_PARAM)).toBe("completed");
  });

  it("keeps the ledger beside the tab", () => {
    const url = new URL(goalsHref("ledger-2", "completed"), "https://x.test");
    expect(url.searchParams.get(GOALS_LEDGER_PARAM)).toBe("ledger-2");
  });
});

describe("parseGoalsTab", () => {
  it("reads a tab the page has", () => {
    expect(parseGoalsTab("completed")).toBe("completed");
  });

  it("falls back to Open Goals without a parameter", () => {
    expect(parseGoalsTab(null)).toBe(DEFAULT_GOALS_TAB);
  });

  it("falls back to Open Goals for a tab the page doesn't have", () => {
    expect(parseGoalsTab("archived")).toBe(DEFAULT_GOALS_TAB);
  });
});

describe("withGoalsTab", () => {
  it("keeps the other parameters", () => {
    const params = withGoalsTab(
      new URLSearchParams({ ledger: "ledger-1" }),
      "completed",
    );
    expect(params.get(GOALS_LEDGER_PARAM)).toBe("ledger-1");
  });

  it("drops the parameter on the default tab", () => {
    const params = withGoalsTab(
      new URLSearchParams({ tab: "completed" }),
      DEFAULT_GOALS_TAB,
    );
    expect(params.has(GOALS_TAB_PARAM)).toBe(false);
  });
});
