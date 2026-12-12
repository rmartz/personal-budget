import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  diffRules,
  parseArgs,
  parseRules,
  readDatabaseUrl,
  syncRules,
} from "./database-rules.mjs";

const DATABASE_URL = "https://example-rtdb.firebaseio.com";
const SOURCE = '// Owner only.\n{ "rules": { ".read": false } }';

function stubFetch(...responses: Response[]) {
  const fetchMock = vi.fn<typeof fetch>();
  for (const response of responses) fetchMock.mockResolvedValueOnce(response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("parseRules", () => {
  it("drops line and block comments", () => {
    const source = '// a\n{ /* b\n c */ "rules": { ".read": false } // d\n}';
    expect(parseRules(source)).toEqual({ rules: { ".read": false } });
  });

  it("keeps comment markers that are inside a rule expression", () => {
    const rule = 'newData.val().matches(/^https:\\/\\//) && "/* x */" != "//"';
    const source = JSON.stringify({ rules: { ".validate": rule } });
    expect(parseRules(source)).toEqual({ rules: { ".validate": rule } });
  });
});

describe("diffRules", () => {
  it("ignores key order", () => {
    const expected = { rules: { ".read": false, ".write": true } };
    const live = { rules: { ".write": true, ".read": false } };
    expect(diffRules(expected, live)).toEqual([]);
  });

  it("reports changed, missing and extra rules by path", () => {
    const expected = { rules: { ".read": false, users: { ".write": "a" } } };
    const live = { rules: { ".read": true, extra: { ".read": true } } };
    expect(diffRules(expected, live)).toEqual([
      "/rules/.read",
      "/rules/extra",
      "/rules/users",
    ]);
  });
});

describe("readDatabaseUrl", () => {
  it.each([
    ["staging", "personal-budget-staging-a99af"],
    ["production", "personal-budget-7d028"],
  ])("reads the %s project's database URL", (environment, project) => {
    const config = readFileSync(
      resolve(import.meta.dirname, `../deployment/${environment}.yml`),
      "utf8",
    );
    expect(readDatabaseUrl(config)).toBe(
      `https://${project}-default-rtdb.firebaseio.com`,
    );
  });

  it("throws when the config has no database URL", () => {
    expect(() => readDatabaseUrl("variables:\n")).toThrow(
      "FIREBASE_DATABASE_URL",
    );
  });
});

describe("parseArgs", () => {
  it("accepts an action and an environment", () => {
    expect(parseArgs(["deploy", "--env=production"])).toEqual({
      action: "deploy",
      environment: "production",
    });
  });

  it.each([
    [["deploy"]],
    [["deploy", "--env=preview"]],
    [["destroy", "--env=staging"]],
    [["check", "--env=staging", "extra"]],
  ])("rejects %j", (argv) => {
    expect(() => parseArgs(argv)).toThrow("Usage");
  });
});

describe("syncRules", () => {
  it("only reads the live rules on check", async () => {
    const fetchMock = stubFetch(Response.json({ rules: { ".read": true } }));
    const drift = await syncRules({
      action: "check",
      databaseUrl: DATABASE_URL,
      source: SOURCE,
      token: "token",
    });
    expect(drift).toEqual(["/rules/.read"]);
    expect(fetchMock.mock.calls.map(([, init]) => init?.method)).toEqual([
      undefined,
    ]);
  });

  it("uploads the source unchanged on deploy, then compares", async () => {
    const fetchMock = stubFetch(
      Response.json({ status: "ok" }),
      Response.json({ rules: { ".read": false } }),
    );
    const drift = await syncRules({
      action: "deploy",
      databaseUrl: DATABASE_URL,
      source: SOURCE,
      token: "token",
    });
    expect(drift).toEqual([]);
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: "PUT",
      body: SOURCE,
    });
  });

  it("reports Firebase's error when the rules are rejected", async () => {
    stubFetch(Response.json({ error: "Line 2: bad rule" }, { status: 400 }));
    await expect(
      syncRules({
        action: "deploy",
        databaseUrl: DATABASE_URL,
        source: SOURCE,
        token: "token",
      }),
    ).rejects.toThrow("Line 2: bad rule");
  });
});
