export const START_USAGE: string;
export const STOP_USAGE: string;

export function parseStartArgs(
  args: readonly string[],
): { error: string } | { name: string; port: number };

export function parseStopArgs(
  args: readonly string[],
): { error: string } | { keepCache: boolean; port: number };
