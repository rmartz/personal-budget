import type { RunningProcess } from "./dev-uat-processes.mjs";

export type ClearResult =
  | { bytes: number; kind: "cleared" }
  | { kind: "kept"; reason: string }
  | { kind: "none" };

type ProcessLister = () => readonly RunningProcess[] | undefined;

export const UNUSED_DAYS: number;

export function listWorktrees(root: string): { linked: string[]; main: string };
export function lastUsed(worktree: string): number;
export function clearCache(
  root: string,
  processLister?: ProcessLister,
): ClearResult;
export function clearUnusedCaches(
  root: string,
  report: (name: string, result: ClearResult) => void,
  processLister?: ProcessLister,
): void;
export function formatSize(bytes: number): string;
