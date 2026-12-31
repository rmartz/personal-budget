---
type: Guide
title: Staging Test Accounts
description: The isolated per-address test users for local testing, starting and stopping a UAT dev server and how its .next build cache is cleared from disk, and the seeded email/password test users in the staging Firebase project.
resource: scripts/seed-staging.mjs
tags:
  [
    staging,
    testing,
    firebase,
    seed,
    preview,
    uat,
    dev-server,
    build-cache,
    disk-space,
  ]
---

# Staging Test Accounts

The **staging** Firebase project has two kinds of test user:

- [Local test users](#local-test-users): one per `<name>.localhost` address, each
  with its own data and no password. Use these to test the app locally.
- [Seeded accounts](#seeded-accounts): three shared accounts with fixed profiles,
  used by the MCP test harness.

## Local test users

Under `next dev`, every `http://<name>.localhost:<port>` address has its own
staging test user. Browsers keep cookies and Firebase's saved sign-in separate per
host, so several addresses stay signed in side by side without affecting each
other.

1. Start the dev server with the staging config in `.env.local`. Pull it with
   `envctl config pull --env staging`: the default target has no Admin SDK
   credentials, so the page would say the test user is not available.
2. Open the page you want to test at an address nobody else is using, such as
   `http://pr-700-review.localhost:3000/accounts`. The name is 1–63 lowercase
   letters, digits and hyphens, and can't start or end with a hyphen.
3. When you are signed out, any page except the sign-in, sign-up and password reset
   pages opens the address's test user page. Click one:
   - **Start with sample data** replaces the user's data with the `active` profile
     below.
   - **Start empty** clears the user's data, like a new user's. The app then
     gives them an empty "General" ledger the first time it reads their ledgers.
   - **Keep existing data** only signs in.

   You land on the page you asked for.

To reset later, or after signing out, open `/test-user` at the same address and
choose again. A reset changes only that address's user. Add `?next=%2F<page>`
(such as `/test-user?next=%2Finvestments`) to land on a page of your choice.

Good to know:

- **Different PRs need different dev servers.** An address picks the user, not the
  code. To test two PRs at once, run one dev server per PR, in its own worktree on
  its own port (`pnpm dev:uat <name> 3021`, see
  [Starting a server for UAT](#starting-a-server-for-uat)).
- **The port isn't part of the user.** `a.localhost:3000` and `a.localhost:3021`
  are the same user, and share cookies. Choose a name that is yours, not only a
  port.
- **Test users stay in staging** until someone deletes them. Any `local-test:` user
  is safe to delete.
- **Plain `localhost` is unchanged** and keeps the normal sign-in page.
- **The sample data's current month is only partly entered,** so `/investments`
  asks you to enter this month's balances in place of a recommendation
  until the rest are entered on `/reconcile`. Each value saves as it is
  entered. Its current allocation comes from the latest month with a balance
  for every holding, which is last month until this month's are all entered.
  Adding a holding reaches the partial state, since no month has its balance
  yet. The targets-only state needs a user with no holding balances in any
  month.
- **Balance states on `/accounts`:** with the sample data, Pursue Checking shows
  this month's balance (Fresh) and Alley Savings last month's (Recent, with a
  tooltip). No account has a balance two or more months old (Stale): a closed
  month can't be edited in the app, so write one for a new account with the
  Admin SDK under `users/local-test:<name>/reconciliations/<YYYY-MM>/accountBalances`.
  Any reset removes it.
- **Past months are fixed history.** The month before last is already closed:
  `/reconcile` shows it read-only, "Closed" with its date, with Electric (since
  renamed "Electric Bill") marked "est." and Rent at its old $1,750. Last month
  is fully entered but open; the first visit after it has ended everywhere
  (12:00 UTC on the 1st) closes it with the setup as it stands then. Renaming an
  account or changing a Bill afterwards leaves both as they closed. Reset
  the user to reopen last month; the month before last is reseeded closed.
- **Bills are on two Ledgers.** Home has Rent (paid from Thrift Checking, the
  same every time), Electric Bill (varying, so its payments are marked "est."),
  Car Insurance (every 6 months, partly set aside) and Gym Membership (charged
  to the rewards card, so Reconcile never lists it). Household has the Phone and
  Water Bills. A Ledger's page lists its Bills on their own tab
  (`/ledgers/[id]?tab=bills`). The app writes their payments on its first server
  read. On `/reconcile` Thrift Checking holds the month's Rent and Pursue
  Checking the rest of its Bills, until each counts as Paid: dated before the day
  that account's balance was entered (the sample enters Pursue Checking's on the
  1st). Older closed months have only their old
  monthly bills, so `/reconcile` shows them closed with no result. To see the
  load error, on `/bills` make `window.fetch` reject URLs containing
  `/api/bills`, click a Bill and wait about 10 seconds for the retries.
- **To make Reconcile's pick of Primary change with a Bill's amount,** leave
  Primary unchosen. On `/bills` add two monthly varying Bills to Home, paid from
  your Primary account: Gas, $2,000, **Next due** (under **Advanced**) the 5th of
  next month, and Internet, $50, on the 8th. On `/accounts` set Pursue Checking's reserve to
  $1,500. On `/reconcile` go to next month, where both Bills can be edited, and
  enter Pursue Checking 3,200, Thrift Checking 2,000, Alley Savings 20,000 and 0
  for each card balance. Changing Gas to 6 makes Thrift Checking Primary: Rent
  stops naming it, and no row moves.
- **To see a Bill's payment post without waiting,** set the Bill's
  **Next due** (under **Advanced** on a monthly one) to tomorrow, then edit it to
  today.
- **To try Reconcile's Paid boxes late in the month,** add a Bill due tomorrow or
  later (**Next due** is under **Advanced** on a monthly one): by then every sample
  payment is in the past. What happens when a balance
  is entered on a later day shows only after a real midnight, so leave
  `/reconcile` open across it. To enter the same amount again, press its digits as
  separate keys: a browser tool that types the whole number at once changes
  nothing.
- **To see deposits scheduled for Ledgers on Reconcile,** add a Ledger deposit dated after
  the sample balances' entry day, the 1st: `/reconcile` lists it as "Scheduled for Ledgers"
  even once its date has passed. Entering every account's balance again counts the ones
  dated by today; **Still correct today** beside a balance does that in one click. To have
  them lower a buy, choose it for Pursue Checking (3,200), enter Thrift Checking 3,000, Alley Savings
  20,000, 0 for the Store Card, Bonds 4,450 and US Stocks 7,200 (a $450 buy), then schedule
  $7,000 for tomorrow to lower it to $260, or $8,000 to remove it.
- **To see Ledger money not invested on Reconcile,** the Holdings must be worth less than the
  sample Ledgers have invested, about $2,200. Choose it for Pursue Checking (3,200), enter Thrift
  Checking 3,000, Alley Savings 20,000, 0 for the Store Card, Bonds 700 and US Stocks 1,500, then
  lower US Stocks to 500: Balanced and Conservative show $1,000 not invested and Aggressive buys
  it. Alley Savings 13,890 covers only $400 of it. For a sale that is partly in cash already, add a
  $2,800 expense dated today to Long-term Savings.
- **Balances settle once per day**: a day's deposits and expenses net out before
  the ledger's cash and investments change, so the order of transactions within
  a day never changes a balance.
- **Try each investment recommendation case by editing the month.** On
  `/reconcile`, edit only the holding balances and "Already invested this
  month"; each change saves as it is entered. With the sample data's $600 ledger
  buys, holdings totalling $2,750 put investments ahead (Balanced still makes the
  ledgers' buy, Conservative sells the gain) and $1,500 puts them behind
  (Aggressive buys to catch up with the cash left over; the others show "Ledger money not
  invested" on `/reconcile`). `/investments` works its
  recommendation out from the stored balances and today's setup, so changing
  the posture there shows each posture's explanation at once.
- **Reach the dashboard's other states through the app.** An expense larger than
  a ledger's balance overspends it. Purchases above a goal's
  target put it over target, and may overspend its ledger too. To complete the
  current month, enter every balance still missing on `/reconcile`: a low
  checking balance leaves a cash gap, and a high one leaves unallocated cash.
- **To see the "no money in your ledgers" message,** choose **Start empty** and
  open `/investments` or `/dashboard`. `/reconcile` shows it once the month has a
  result: add a Short-term account on `/accounts` and enter its balance.
- **Goal funding is replayed from the ledger,** so a deposit, an edit or a goal
  change shows on the goals at once. Closing, deleting or moving a goal uses up
  one of the sample data's open goals, so reset with **Start with sample data**
  between such tries. Any open goal closes from **Close goal** on its page
  (`/goals/<id>/purchase`), or by recording a purchase with **Record and close
  goal**. Moving a goal is in **Edit goal** on that page, which has the
  Ledger field.
- **A deposit can be for one goal.** Emergency Fund's "Birthday money for the
  trip", dated this month, is earmarked for Vacation: its row reads "For goal:
  Vacation", and Vacation takes all $200 before any share by priority. Add
  Deposit's **For** field earmarks a new deposit, and Edit changes or clears it.
  Once a goal moves out of a ledger, every deposit there dated on or before the
  move keeps what it is for: to see the lock, move Emergency Fund's Three-month
  buffer to another ledger (Vacation has a purchase, so it stays), then edit
  "Birthday money for the trip" or backdate a new deposit. The **For** field shows locked, with the move day.
- **A deposit can be one-off.** Long-term Savings' "Opening balance" row is
  marked one-off and reads "One-off: left out of projections". New Deposit and
  Edit offer the one-off checkbox only on a deposit for all goals. Projections
  show on a goal's page (`/goals/<id>/purchase`), as its own expected date and
  its siblings' dates, and ignore one-off deposits.
- **A goal's page shows its own funding.** Vacation's page has the same funded
  and remaining figures as its card on `/goals`, its funding history ($450 from
  January's deposit and the $200 earmark), and **Fund goal**, which opens Add
  Deposit for Vacation on Emergency Fund. Each **Fund goal** deposit stays on
  that host's user, so for the exact figures above use a host of your own with
  **Start with sample data**.
- **A new goal has no expected date** until its ledger has a deposit for all
  goals dated in an earlier month. On a **Start empty** user, add a goal, then
  use **Fund goal**, set **For** back to all goals and backdate the deposit to
  last month: the date appears. A deposit for the goal alone doesn't count.
- **To see the cash-cap warning locally,** move the sample data's Three-month
  buffer into Car Maintenance: its target is above that ledger's $2,000 cash cap.
  The test-user page offers only the sample data, not the seeded `edge` profile.
- **To fill both tabs on a Ledger,** add a Budget and a Goal to Home, which has
  only Bills. For the warning mark on its Bills tab, add a $5,000 monthly Bill.
- **To reorder rows with the keyboard,** focus a "Reorder <name>" button, press
  Space, the arrow keys, then Space, and wait a second after each key.
- **To test a record that can't be read,** use **Export my data** on `/profile`,
  break a value in a copy of the file (a string for an amount, say), and load the
  copy with **Restore from a file…**. Restoring the original repairs it. An agent
  can attach the file with Claude in Chrome's `file_upload`, on the hidden file
  input beside the button.
- **To see a Bill due on the 31st that is next due in a shorter month,** create a
  quarterly Bill next due February 28th, then use the same export and restore to
  set its `cadence.anchorOn` (under `budgetLedgerSavingsGoals/<ledger>/<id>`) to
  August 31st. A new Bill's next due day is always its first, so the app can't
  create one directly.
- **To try a negative amount,** use New Account's Starting balance on
  `/accounts` and cancel: most amount fields take only positive amounts and
  refuse a "-", and Reconcile's inputs that take negatives save as you type.
  Type into a positive-only field without the sign: the built-in browser's
  `type` sends "-12.5" whole, so the field refuses all of it.
- **Each browser signs in separately:** Chrome and the app's built-in browser each
  need their own click on **Keep existing data**.
- **There is no dark theme,** so there is nothing to check in dark mode.
- **To see a new Bill's "Already set aside" fill in by itself,** add a yearly one to
  Long-term Savings, which has money free. Home has only $40.00 free, so any larger
  amount there is refused.
- **Enter on a focused dropdown in the built-in browser** submits the form. To change it
  from the keyboard, type its option's first letter.
- **Date fields in the built-in browser:** the `type` action does nothing in a native
  date input. Set it with `form_input` and a `YYYY-MM-DD` value, or half-type a date with the
  `key` action, one digit at a time (`1 2 1 5`).

The user is a real staging account with the uid `local-test:<name>`, so database
rules apply as usual. The server signs it in with a custom token from
`POST /api/test-user`, which refuses unless the app runs under `next dev`, the host
is `<name>.localhost`, the server's and browser's Firebase config both name the
staging project, and the request comes from the same origin. The endpoint and page
are `route.dev.ts` and `page.dev.tsx` files, which `next.config.ts` routes only
under `next dev`, so a production build doesn't contain them.

`next dev` also listens on the local network, where a caller can fake the host and
origin. All that gains them is a `local-test:` user in staging. To close it off,
run `pnpm dev -H 127.0.0.1`. [`pnpm dev:uat`](#starting-a-server-for-uat) does
this already.

### Starting a server for UAT

Agents start and stop a dev server for someone to test on with only these two
commands, run in the worktree:

```bash
pnpm dev:uat <name> <port>   # e.g. pnpm dev:uat pr-700-review 3021
pnpm dev:uat:stop <port>     # add --keep-cache when only restarting
```

`dev:uat` starts `next dev` in the background and prints
`http://<name>.localhost:<port>` once the server answers. The name follows the
[address rule](#local-test-users) above. The port is 3000–3999. Neither command
takes any other argument than these, in this order.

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

### Clearing build caches

A server leaves a `.next` build cache of about 0.3 to 1.7 GB in its worktree, which
filled the disk once many worktrees had one. So the commands delete them, and say
what they cleared:

- **`pnpm dev:uat:stop <port>`** deletes the cache of the worktree its server ran
  from. The next start there compiles from scratch, so when you are only
  restarting the server, such as on a new version of the PR, keep the cache with
  `pnpm dev:uat:stop <port> --keep-cache`.
- **`pnpm dev:uat <name> <port>`** clears the caches in the repository's other
  worktrees that nothing has used for 3 days, for servers that crashed or were
  never stopped. It does this in the background, so the server doesn't wait for
  it. The result is in `.dev-uat/clean-up.log`.

The root checkout's cache is never deleted, nor is a `.next` that is a symlink. A
worktree's cache is also kept while any program is running there, however it was
started: a dev server, build, Storybook or test run, or an editor. Only shells,
Claude Code sessions and a few basic tools don't count. If it can't tell, it keeps
the cache. `dev:uat:stop` waits up to 5 seconds for such a program to end, then
says which one it was. To clear the cache by hand after that, delete the
worktree's `.next` folder.

"Used" means written to: the newest change to the files Next.js writes at every
start and compile, or to the server's record and log. How a cache is cleared
without a lock, though a server could start at any moment, is explained in
[`scripts/dev-uat-cache.mjs`](../scripts/dev-uat-cache.mjs).

## Seeded accounts

`scripts/seed-staging.mjs` seeds a small set of email/password test users, each
with a distinct, recognizable data profile. It never touches production — see
[Safety](#safety). The profiles live in
[`src/server/test-user/staging-profiles.ts`](../src/server/test-user/staging-profiles.ts),
which the local test users share (its reconciliations are in
`staging-reconciliations.ts` beside it).

| Email                   | Profile                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `new-user@staging.test` | **New user** — no data until the app first reads its ledgers, which creates its empty "General" one.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `active@staging.test`   | **Active user** — five ledgers (two cash-capped, one of them, Car Maintenance, with a cap raised from $250 on Feb 1 so its January deposit keeps the split it had under the old cap, a Fuel budget with gas spent from it in the seed month, and a Parking budget with no cap; one with a deposit dated in the seed month and an expense larger than its cash and a deposit the same day that covers it; Home (#1291), with four Bills: Rent, Electric Bill, Car Insurance and a card's Gym Membership; and Household (#1291), dated in the seed month, with a $60 Phone Bill due every 2 weeks from the 1st, a $100 weekly Groceries Budget that only the engine gives a cadence, and a quarterly Water Bill first due in two months, whose paycheck is too small for all three allowances, and whose Bill payments the app writes on its first server read), transactions, three savings goals (one partly bought, its airfare linked to a ledger expense; one closed by its purchase with Record and close goal, under Closed Goals), three annuities (one whose term has ended), reconciliation accounts, two credit cards, two investment accounts, a partly entered current month on Reconcile (checking, entered mid-month, and the rewards card), a fully entered last month, a closed month before it and eight older closed months with only their bills entered, and a Balanced posture. |
| `edge@staging.test`     | **Edge cases** — a goal fully funded by its ledger's deposit, whose target is above that ledger's cash cap (it shows the cash-cap warning).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

The data shapes match the [Firebase Realtime Database Schema](database-schema.md).
Login is normally by **custom token** (the MCP test harness mints one via the Admin
SDK — see [Testing the MCP server](mcp-server-testing.md)), so these accounts need
**no shared password**. `STAGING_TEST_PASSWORD` is optional — set it only if you want
to sign in by password on the deployed staging site (locally, use a
[local test user](#local-test-users)); otherwise the seed assigns
each account a random throwaway that nobody reads.

## Running the seed

The script uses the Firebase Admin SDK against the staging project, reading the same
Firebase vars as `src/lib/firebase/admin.ts`. The simplest source is `.env.local` from
`envctl config pull --env staging` (see the MCP testing guide):

```bash
node --env-file-if-exists=.env.local scripts/seed-staging.mjs
```

Or provide them explicitly (`STAGING_TEST_PASSWORD` optional):

```bash
export FIREBASE_PROJECT_ID="personal-budget-staging-…"   # must contain "staging"
export FIREBASE_CLIENT_EMAIL="…@…iam.gserviceaccount.com"
export FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n…"
export FIREBASE_DATABASE_URL="https://personal-budget-staging-…-default-rtdb.firebaseio.com"

node scripts/seed-staging.mjs
```

Each account is created if missing (its password is (re)set on every run), then
its `/users/{uid}` subtree is written with a single `set()`.

## Idempotency

Re-running is safe: profiles use deterministic child keys and each user's subtree
is written with one `set()`, so a re-run upserts the same nodes rather than
duplicating — and resets the account to its known profile (any manual edits made
while testing are overwritten). The one moving part is the active user's
current-month deposit, dated in whichever month the seed runs so the Investments
page has this month's activity to show.

## Safety

The script **refuses to run** unless `FIREBASE_PROJECT_ID` names a staging
project (its id must contain `"staging"`), so it can never seed production. The
separate staging Firebase project (#319) is the real safety boundary; the emails
use the non-routable `.test` TLD and the password comes only from
`STAGING_TEST_PASSWORD` — no production credentials are ever referenced.
