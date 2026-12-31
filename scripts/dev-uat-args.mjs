/**
 * Argument checks for `pnpm dev:uat` and `pnpm dev:uat:stop` (scripts/dev-uat.mjs).
 *
 * Each command takes exactly its arguments, and each argument must match a
 * strict pattern, so an allow rule for the commands can't be used to pass
 * anything else through.
 */

// The same rule as the test-user host check: 1–63 lowercase letters, digits
// and hyphens, not starting or ending with a hyphen.
const NAME_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const PORT_PATTERN = /^3[0-9]{3}$/;

export const START_USAGE = "Usage: pnpm dev:uat <name> <port>";
export const STOP_USAGE = "Usage: pnpm dev:uat:stop <port> [--keep-cache]";

function parsePort(value) {
  if (!PORT_PATTERN.test(value)) {
    return {
      error: `Invalid port "${value}": use a whole number from 3000 to 3999.`,
    };
  }
  return { port: Number(value) };
}

export function parseStartArgs(args) {
  if (args.length !== 2) return { error: START_USAGE };
  const [name, portArg] = args;
  if (!NAME_PATTERN.test(name)) {
    return {
      error: `Invalid name "${name}": use 1–63 lowercase letters, digits and hyphens, not starting or ending with a hyphen.`,
    };
  }
  const parsed = parsePort(portArg);
  return "error" in parsed ? parsed : { name, port: parsed.port };
}

export function parseStopArgs(args) {
  const [portArg, option, ...rest] = args;
  if (
    portArg === undefined ||
    rest.length > 0 ||
    (option !== undefined && option !== "--keep-cache")
  ) {
    return { error: STOP_USAGE };
  }
  const parsed = parsePort(portArg);
  return "error" in parsed
    ? parsed
    : { keepCache: option !== undefined, port: parsed.port };
}
