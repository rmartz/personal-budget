export interface RunningProcess {
  name: string;
  paths: string[];
  pid: number;
}

export function parseLsof(output: string): RunningProcess[];
export function listProcesses(): RunningProcess[] | undefined;
export function ownProcessIds(): Set<number>;
export function describeUse(
  folders: readonly string[],
  processes: readonly RunningProcess[] | undefined,
  ignoredPids: ReadonlySet<number>,
): string | undefined;
