---
type: Guide
title: Running a UAT dev server, and clearing its build cache
description: How to start and stop a dev server for UAT with pnpm dev:uat and pnpm dev:uat:stop, and how the .next build caches that fill the disk are deleted, what keeps one, and how to keep it across a restart.
resource: scripts/dev-uat.mjs
tags: [uat, dev-server, build-cache, disk-space, worktrees, testing]
---

# Running a UAT dev server, and clearing its build cache

## Starting a server for UAT

Agents start and stop a dev server for someone to test on with only these two
commands, run in the worktree:

```bash
pnpm dev:uat <name> <port>   # e.g. pnpm dev:uat pr-700-review 3021
pnpm dev:uat:stop <port> [--keep-cache]
```

`dev:uat` starts `next dev` in the background and prints
`http://<name>.localhost:<port>` once the server answers. The name follows the
[address rule](staging-test-accounts.md#local-test-users). The port is 3000–3999. Each
command takes only these arguments, in this order.

The server's record and log go in the gitignored `.dev-uat/` folder, as
`<port>.json` and `<port>.log`. The server listens on `127.0.0.1` only.

If this worktree's server already runs on the port, `dev:uat` waits for it and
starts no other. It refuses a port that any other process holds. `dev:uat:stop`
stops only the server that `dev:uat` recorded for the port, and leaves any other
process alone.

Next.js runs one dev server per folder, so a worktree has one `dev:uat` server
at a time, and `pnpm dev` can't run beside it. To test another PR, start its
server from that PR's worktree.

Both commands also [clear build caches](#clearing-build-caches).

Fixed commands let the owner allow them once, in `.claude/settings.json` or
`.claude/settings.local.json`, instead of approving every start:

```json
"Bash(pnpm dev:uat *)",
"Bash(pnpm dev:uat:stop *)"
```

The rules allow nothing passed in, but they do run this worktree's own code:
`next dev` runs the app, its config and `node_modules`, and pnpm runs the
`package.json` of the folder it is called in.

## Clearing build caches

A server leaves a `.next` build cache of about 0.3 to 1.7 GB in its worktree, which
filled the disk once many worktrees had one. So the commands delete them, and say
what they cleared:

- **`pnpm dev:uat:stop <port>`** deletes the cache of the worktree its server ran
  from. The next start there compiles from scratch, so when you are only
  restarting the server, such as on a new version of the PR, keep the cache with
  `pnpm dev:uat:stop <port> --keep-cache`.
- **`pnpm dev:uat <name> <port>`** clears the caches in the repository's other
  worktrees that nothing has used for 3 days, for servers that crashed or were
  ended without `dev:uat:stop`. It does this in the background, so the server
  doesn't wait for it. The result is in `.dev-uat/clean-up.log`.

The root checkout's cache is never deleted, nor is a `.next` that is a symlink. A
worktree's cache is also kept while any program is running there, however it was
started: a dev server, build, Storybook or test run, or an editor. So a server
left running keeps its cache until someone stops it. Only shells, Claude Code
sessions and a few basic tools don't count. If the commands can't tell, they keep
the cache.

`dev:uat:stop` waits up to 5 seconds for such a program to end, then says which one
it was. It clears nothing when no server was recorded for the port. To clear a cache
it kept, delete the worktree's `.next` folder yourself once nothing runs there.

"Used" means written to: the newest change to the files Next.js writes at every
start and compile, or to the server's record and log. How a cache is cleared
without a lock, though a server could start at any moment, is explained in
[`scripts/dev-uat-cache.mjs`](../scripts/dev-uat-cache.mjs).
