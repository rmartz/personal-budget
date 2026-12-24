export const PRUNE_AFTER_MS: number;

interface Snapshot {
  exists: () => boolean;
  val: () => unknown;
}

interface Ref {
  get: () => Promise<Snapshot>;
  orderByKey: () => {
    limitToFirst: (limit: number) => { get: () => Promise<Snapshot> };
  };
  remove: () => Promise<void>;
  update: (value: Record<string, unknown>) => Promise<void>;
}

export interface FinisherDatabase {
  ref: (path: string) => Ref;
}

export interface FinisherAuth {
  deleteUser: (uid: string) => Promise<void>;
  revokeRefreshTokens: (uid: string) => Promise<void>;
  updateUser: (uid: string, update: { disabled: boolean }) => Promise<unknown>;
}

export interface DeletionPlan {
  finish: string[];
  prune: string[];
}

export interface DeletionRun extends DeletionPlan {
  failed: string[];
}

export function checkTarget(
  env: Record<string, string | undefined>,
  project: string,
): void;

export function parseArgs(argv: string[]): { apply: boolean; project: string };

export function planDeletions(records: unknown, now: Date): DeletionPlan;

export function finishDeletion(options: {
  auth: FinisherAuth;
  db: FinisherDatabase;
  now: Date;
  uid: string;
}): Promise<void>;

export function run(options: {
  apply: boolean;
  auth: FinisherAuth;
  db: FinisherDatabase;
  log: (line: string) => void;
  now: Date;
}): Promise<DeletionRun>;
