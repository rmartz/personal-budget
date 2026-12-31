export function canonicalPath(path: string): string;
export function listWorktrees(root: string): {
  linked: { gitDir: string; path: string }[];
  main: string;
};
export function lastUsed(worktree: string): number;
export function sizeOf(path: string): number;
