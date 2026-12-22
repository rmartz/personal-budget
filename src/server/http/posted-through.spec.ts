import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { postedThroughParam } from "@/server/http/posted-through";

function param(query: string) {
  return postedThroughParam(
    new NextRequest(`http://localhost/api/ledgers${query}`),
  );
}

// 18:00 UTC: 2026-12-22 in UTC−12, 2026-12-23 in UTC+14.
beforeEach(() => {
  vi.useFakeTimers({
    now: new Date("2026-12-22T18:00:00.000Z"),
    toFake: ["Date"],
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("postedThroughParam", () => {
  it("takes a day that is today somewhere", () => {
    expect(param("?postedThrough=2026-12-23")).toEqual({
      ok: true,
      postedThrough: "2026-12-23",
    });
  });

  it("moves a day already over everywhere to the earliest today", () => {
    expect(param("?postedThrough=2026-12-21")).toEqual({
      ok: true,
      postedThrough: "2026-12-22",
    });
  });

  it("moves a day not yet begun anywhere to the latest today", () => {
    expect(param("?postedThrough=2026-12-25")).toEqual({
      ok: true,
      postedThrough: "2026-12-23",
    });
  });

  it("cuts a read without one at the server's day, UTC−12's", () => {
    // 05:00 UTC: still 2026-12-21 in UTC−12, though 2026-12-22 in UTC.
    vi.setSystemTime(new Date("2026-12-22T05:00:00.000Z"));
    expect(param("")).toEqual({ ok: true, postedThrough: "2026-12-21" });
  });

  it("refuses a value that isn't a day", () => {
    const result = param("?postedThrough=2026-12-32");
    expect(result.ok ? undefined : result.response.status).toBe(400);
  });
});
