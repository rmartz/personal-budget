import { FirebaseAuthError } from "firebase-admin/auth";

/**
 * An in-memory Auth and Realtime Database for the account-deletion specs.
 * `failures` makes the next N calls of a step reject, to test partial
 * failures and retries.
 */

export interface FakeUser {
  disabled: boolean;
  revoked: boolean;
}

export interface FakeToken {
  auth_time: number;
  firebase: { sign_in_provider: string };
  uid: string;
}

type Tree = Record<string, unknown>;

export const fake = {
  db: {} as Tree,
  failures: { deleteUser: 0, remove: 0, revokeRefreshTokens: 0, updateUser: 0 },
  tokens: new Map<string, FakeToken>(),
  users: new Map<string, FakeUser>(),
};

function authError(code: string): FirebaseAuthError {
  return new FirebaseAuthError({ code, message: code });
}

function failing(step: keyof typeof fake.failures): boolean {
  if (fake.failures[step] === 0) return false;
  fake.failures[step] -= 1;
  return true;
}

function read(path: string): unknown {
  return path
    .split("/")
    .reduce<unknown>(
      (node, key) =>
        typeof node === "object" && node !== null
          ? (node as Tree)[key]
          : undefined,
      fake.db,
    );
}

function write(path: string, value: unknown): void {
  const keys = path.split("/");
  const last = keys.pop() ?? "";
  let node = fake.db;
  for (const key of keys) {
    const child = node[key];
    node[key] = typeof child === "object" && child !== null ? child : {};
    node = node[key] as Tree;
  }
  if (value === undefined) {
    // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- a fake database path
    delete node[last];
  } else {
    node[last] = value;
  }
}

export const fakeAuth = {
  deleteUser: (uid: string) => {
    if (failing("deleteUser")) return Promise.reject(new Error("Auth down"));
    return fake.users.delete(uid)
      ? Promise.resolve()
      : Promise.reject(authError("user-not-found"));
  },
  getUser: (uid: string) => {
    const user = fake.users.get(uid);
    return user
      ? Promise.resolve({ disabled: user.disabled, uid })
      : Promise.reject(authError("user-not-found"));
  },
  revokeRefreshTokens: (uid: string) => {
    if (failing("revokeRefreshTokens")) {
      return Promise.reject(new Error("Auth down"));
    }
    const user = fake.users.get(uid);
    if (!user) return Promise.reject(authError("user-not-found"));
    user.revoked = true;
    return Promise.resolve();
  },
  updateUser: (uid: string, { disabled }: { disabled: boolean }) => {
    if (failing("updateUser")) return Promise.reject(new Error("Auth down"));
    const user = fake.users.get(uid);
    if (!user) return Promise.reject(authError("user-not-found"));
    user.disabled = disabled;
    return Promise.resolve();
  },
  verifyIdToken: (token: string, checkRevoked?: boolean) => {
    const decoded = fake.tokens.get(token);
    if (!decoded) return Promise.reject(authError("argument-error"));
    if (checkRevoked === true) {
      const user = fake.users.get(decoded.uid);
      if (!user) return Promise.reject(authError("user-not-found"));
      if (user.disabled) return Promise.reject(authError("user-disabled"));
      if (user.revoked) return Promise.reject(authError("id-token-revoked"));
    }
    return Promise.resolve(decoded);
  },
};

function snapshotAt(path: string) {
  const value = read(path);
  return Promise.resolve({
    exists: () => value !== undefined,
    val: () => value,
  });
}

export const fakeDatabase = {
  ref: (path: string) => ({
    get: () => snapshotAt(path),
    orderByKey: () => ({
      limitToFirst: () => ({ get: () => snapshotAt(path) }),
    }),
    remove: () => {
      if (failing("remove")) return Promise.reject(new Error("DB down"));
      write(path, undefined);
      return Promise.resolve();
    },
    set: (value: unknown) => {
      write(path, structuredClone(value));
      return Promise.resolve();
    },
    update: (value: Tree) => {
      write(path, { ...(read(path) as Tree), ...value });
      return Promise.resolve();
    },
  }),
};
