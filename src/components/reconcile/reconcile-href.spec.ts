import { describe, expect, it } from "vitest";

import {
  RECONCILE_MONTH_PARAM,
  reconcileHref,
} from "@/components/reconcile/reconcile-href";

describe("reconcileHref", () => {
  it("puts the month in the parameter the Reconcile page reads", () => {
    const url = new URL(reconcileHref("2026-09"), "https://example.test");
    expect([url.pathname, url.searchParams.get(RECONCILE_MONTH_PARAM)]).toEqual(
      ["/reconcile", "2026-09"],
    );
  });
});
