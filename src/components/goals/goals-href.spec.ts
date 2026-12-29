import { describe, expect, it } from "vitest";

import {
  DEFAULT_GOALS_STATUS,
  GOALS_LEDGER_PARAM,
  GOALS_STATUS_PARAM,
  goalsHref,
  parseGoalsStatus,
  withGoalsStatus,
} from "@/components/goals/goals-href";
import { GOALS_SORT_PARAM } from "@/components/goals/goals-sort";

describe("goalsHref", () => {
  it("links to every goal without a ledger", () => {
    expect(goalsHref()).toBe("/goals");
  });

  it("puts the ledger in the parameter the Goals page reads", () => {
    const url = new URL(goalsHref("rainy day/2"), "https://example.test");
    expect(url.searchParams.get(GOALS_LEDGER_PARAM)).toBe("rainy day/2");
  });
});

describe("goalsHref — sort (#1067)", () => {
  it("keeps By ETA in the sort parameter", () => {
    const url = new URL(goalsHref(undefined, "open", "eta"), "https://x.test");
    expect(url.searchParams.get(GOALS_SORT_PARAM)).toBe("eta");
  });

  it("leaves the default sort out of the URL", () => {
    expect(goalsHref(undefined, "open", "priority")).toBe("/goals");
  });
});

describe("goalsHref — tab", () => {
  it("leaves the default tab out of the URL", () => {
    expect(goalsHref(undefined, "open")).toBe("/goals");
  });

  it("names Closed Goals in the status parameter", () => {
    const url = new URL(goalsHref(undefined, "closed"), "https://x.test");
    expect(url.searchParams.get(GOALS_STATUS_PARAM)).toBe("closed");
  });

  it("keeps the ledger beside the tab", () => {
    const url = new URL(goalsHref("ledger-2", "closed"), "https://x.test");
    expect(url.searchParams.get(GOALS_LEDGER_PARAM)).toBe("ledger-2");
  });
});

describe("parseGoalsStatus", () => {
  it("reads a tab the page has", () => {
    expect(parseGoalsStatus("closed")).toBe("closed");
  });

  it("falls back to Open Goals without a parameter", () => {
    expect(parseGoalsStatus(null)).toBe(DEFAULT_GOALS_STATUS);
  });

  it("falls back to Open Goals for a tab the page doesn't have", () => {
    expect(parseGoalsStatus("archived")).toBe(DEFAULT_GOALS_STATUS);
  });
});

describe("withGoalsStatus", () => {
  it("keeps the other parameters", () => {
    const params = withGoalsStatus(
      new URLSearchParams({ ledger: "ledger-1" }),
      "closed",
    );
    expect(params.get(GOALS_LEDGER_PARAM)).toBe("ledger-1");
  });

  it("drops the parameter on the default tab", () => {
    const params = withGoalsStatus(
      new URLSearchParams({ status: "closed" }),
      DEFAULT_GOALS_STATUS,
    );
    expect(params.has(GOALS_STATUS_PARAM)).toBe(false);
  });
});
