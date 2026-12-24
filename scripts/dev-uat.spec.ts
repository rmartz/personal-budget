import { describe, expect, it } from "vitest";

import { parseStartArgs, parseStopArgs } from "./dev-uat.mjs";

describe("parseStartArgs", () => {
  it("accepts a name and a port", () => {
    expect(parseStartArgs(["pr-700-review", "3021"])).toEqual({
      name: "pr-700-review",
      port: 3021,
    });
  });

  it("accepts the lowest and highest port", () => {
    expect(parseStartArgs(["a", "3000"])).toEqual({ name: "a", port: 3000 });
    expect(parseStartArgs(["a", "3999"])).toEqual({ name: "a", port: 3999 });
  });

  it.each([[[]], [["a"]], [["a", "3021", "extra"]], [["--", "a", "3021"]]])(
    "refuses %j, which isn't exactly two arguments",
    (args) => {
      expect(parseStartArgs(args)).toHaveProperty("error");
    },
  );

  it.each([
    "UPPER",
    "-lead",
    "trail-",
    "has_underscore",
    "has.dot",
    "has space",
    "a;rm -rf",
    "$(whoami)",
    "",
    "a".repeat(64),
  ])("refuses the name %j", (name) => {
    expect(parseStartArgs([name, "3021"])).toHaveProperty("error");
  });

  it("accepts a 63-character name", () => {
    const name = "a".repeat(63);
    expect(parseStartArgs([name, "3021"])).toEqual({ name, port: 3021 });
  });

  it.each([
    "2999",
    "4000",
    "80",
    "3021.5",
    "03021",
    "+3021",
    " 3021",
    "3e3",
    "abc",
  ])("refuses the port %j", (port) => {
    expect(parseStartArgs(["a", port])).toHaveProperty("error");
  });
});

describe("parseStopArgs", () => {
  it("accepts a port", () => {
    expect(parseStopArgs(["3021"])).toEqual({ port: 3021 });
  });

  it.each([[[]], [["3021", "3022"]], [["a", "3021"]]])(
    "refuses %j, which isn't exactly one argument",
    (args) => {
      expect(parseStopArgs(args)).toHaveProperty("error");
    },
  );

  it.each(["4000", "2999", "3021;ls", "-1"])("refuses the port %j", (port) => {
    expect(parseStopArgs([port])).toHaveProperty("error");
  });
});
