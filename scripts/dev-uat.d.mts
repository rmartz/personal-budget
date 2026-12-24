export function parseStartArgs(
  args: readonly string[],
): { error: string } | { name: string; port: number };

export function parseStopArgs(
  args: readonly string[],
): { error: string } | { port: number };
