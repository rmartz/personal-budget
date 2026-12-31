import type { RunningProcess } from "./dev-uat-processes.mjs";

export type ClearResult =
  | { bytes: number; kind: "cleared" }
  | { kind: "in-use" | "kept"; reason: string }
  | { kind: "none" };

export type ProcessLister = () => readonly RunningProcess[] | undefined;

export const UNUSED_DAYS: number;

export function clearCache(
  root: string,
  processLister?: ProcessLister,
): ClearResult;
export function clearUnusedCaches(
  root: string,
  report: (name: string, result: ClearResult) => void,
  processLister?: ProcessLister,
): void;
