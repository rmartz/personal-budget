import type { ProcessLister } from "./dev-uat-cache.mjs";

export function formatSize(bytes: number): string;
export function startCleanUp(root?: string): () => void;
export function clearOwnCache(
  keepCache: boolean,
  options?: {
    processLister?: ProcessLister;
    root?: string;
    timeoutMs?: number;
  },
): Promise<boolean>;
