# Personal Budget

Personal Budget is a web app that ties together what your money is for and where it actually sits. You divide it into Ledgers, such as household, car or an emergency fund. Once a month you enter what your bank and investment accounts hold, and the app works out which transfers and trades would bring them in line with your plan.

**Live app:** [budget.reedmartz.com](https://budget.reedmartz.com). It needs an account, and a new one starts empty, so the screenshots here are the quickest look.

This is a portfolio project by Reed Martz, built with TypeScript, Next.js and Firebase. AI agents write the code under Reed's direction, and [how that works](#how-it-is-built-with-ai-agents) is part of what the repo is meant to show.

![A Household Ledger with a $700 balance, a Groceries Budget, Water and Phone Bills, and the Phone Bill's next two payments already scheduled](docs/images/ledger.png)

_Every screenshot uses made-up sample data._

## Why it exists

A bank balance says how much money you have, not what it is for. One savings account can hold an emergency fund, next year's car insurance and a vacation. A spreadsheet or budgeting app can track those purposes, but then someone still has to work out what to move between real accounts, and how much of the savings can stay invested.

Personal Budget is for people who plan by purpose, spread their money over several accounts and invest part of it. It does that last step for them. It only advises: it doesn't connect to a bank or move any money.

## How it works

- **Ledgers** each keep the money for one area of your life apart. A Ledger can have a cash cap, and deposits above it count as money to invest.
- **Bills** are recurring costs, such as rent or a quarterly water bill. A Bill belongs to a Ledger, sets money aside ahead of each due date and records its own payments.
- **Budgets** set an amount for regular spending, such as groceries. What you don't spend carries over, up to a cap if you set one.
- **Goals** are things you're saving up for. Each has a target, a priority that decides its share of new deposits and, once there are regular deposits to go by, an estimated date.
- **Reconcile** is the monthly check: where the money is, and where it should go. It compares the balances you enter with the cash your Ledgers and upcoming payments need, then lists the transfers to make and what to buy or sell.

![Two Goals, each with the money available, how much is funded, how much is still to go and an estimated date](docs/images/goals.png)

![The Investments page recommending a $450 buy, with the reason in words](docs/images/investments.png)

## Engineering worth a look

**Goal and Budget funding is worked out, not stored as a balance.** The app [replays a Ledger's transactions day by day](src/lib/goal-ledger-funding.ts) to work out how much each Goal, Budget and Bill holds. Correcting an old Expense therefore updates the funding that follows from it. Priorities and targets keep [their earlier values by date](src/lib/settings-history.ts), so changing one today doesn't rewrite last month. Splits are made in whole cents and [always add up to the deposit](src/lib/goal-allocation.ts).

**Reconcile's calculation is pure.** [`calculateReconciliation`](src/lib/reconciliation/reconciliation-result.ts) takes a month's balances and returns a plan, with no database or clock. Each trade it recommends comes with [the rule that decided it and the figures behind it](src/lib/reconciliation/posture-recommendation.ts), so the page can explain the advice using the calculation's own numbers.

**Uneven Bills cost a steady amount.** A Bill due every two weeks falls three times in some months. The [schedule module](docs/schedule.md) smooths that into a level monthly amount and spreads any shortfall over the months before it matters. Its tests check the size of the safety buffer against [every month of a 400-year calendar](src/lib/schedule/schedule-tests/worst-cases.spec.ts).

**Bad data is reported, not hidden.** A stored record that no longer matches its schema doesn't crash the page or silently vanish from a total. [One set of helpers](src/lib/firebase/read-or-report.ts) reads stored records, reports any it can't read and tells the user that something may be missing. A [custom lint rule](eslint-rules/no-unreported-read.ts) flags the common ways of going around them.

**Deleting an account survives failure.** It spans two systems, Firebase Auth and the database, and either can fail halfway. The deletion is [recorded first, and every step is safe to repeat](docs/authentication.md#deleting-an-account). Database rules refuse writes from the browser once it has begun, so a tab left open can't put data back.

## How it is built with AI agents

Claude Code agents write nearly all of the code. Reed decides what to build, settles the design questions and tests the features people will use. The repo is set up so that agents can work in parallel without quality depending on anyone's memory:

- **Instructions live beside the code.** [`AGENTS.md`](AGENTS.md) holds the rules for the whole repo, and each area has its own file with only what applies there. Agents read [the docs](docs/index.md) before a task and write down what they had to research.
- **Review feedback becomes a check.** After fixing a problem, an agent has to ask how to [stop it from happening again](AGENTS.md#preventing-recurrence): first with a type that rules it out, then a lint rule, then a test, and with a written rule only as a last resort. The repo's [custom ESLint rules](eslint-rules/index.ts) replace conventions that reviews once checked by hand, or stop a specific bug from coming back.
- **Agents review their own pull requests, in public.** Separate agents check the approach, the conventions and the defects, and each round's findings are posted on the PR. [This round](https://github.com/rmartz/personal-budget/pull/1316#issuecomment-8175877750), on the PR that added Bills to Ledgers, didn't pass, and the PR shows the rounds that followed.
- **New features wait for a person.** A [merge check](docs/deploys-and-pr-checks.md#pr-policy-and-the-uat-gate) holds a feature or fix until it is marked as tested by a person or as not needing that test.
- **Each agent tests as its own user.** In development, every `<name>.localhost` address has [its own test user, with sample data to start from](docs/staging-test-accounts.md#local-test-users), so parallel sessions don't disturb each other.

## Stack

TypeScript in strict mode, [Next.js](https://nextjs.org/) (App Router) and React, with [Tailwind CSS](https://tailwindcss.com/) and [shadcn/ui](https://ui.shadcn.com/). Data and sign-in use [Firebase](https://firebase.google.com/) Realtime Database and Authentication, with live subscriptions and [TanStack Query](https://tanstack.com/query) in the browser. Tests run in [Vitest](https://vitest.dev/) and [Storybook](https://storybook.js.org/). The app is hosted on [Vercel](https://vercel.com/), with errors reported to [Sentry](https://sentry.io/).

An early [MCP server](src/app/api/mcp/route.ts) also lets AI assistants work with Ledgers and read Goals, transactions and Reconcile. It has no sign-in flow for outside clients yet.

[The docs index](docs/index.md) lists the reference pages, including [the database schema](docs/database-schema.md).

## Run it locally

You need [Node.js](https://nodejs.org/) 26 and [pnpm](https://pnpm.io/) 12.

```bash
pnpm install
```

The app needs a Firebase project. With access to this project's Vercel account, [`envctl`](https://github.com/rmartz/envctl) writes its settings to `.env.local`. Install and sign in to the tools once as [`AGENTS.md`](AGENTS.md#common-commands) describes, then pull the staging settings:

```bash
envctl config pull --env staging --force
```

`--force` replaces any `.env.local` already there. Without that access, copy [`.env.example`](.env.example) to `.env.local` and fill in a Firebase project of your own, with Realtime Database, the Email/Password and Google sign-in providers, and the rules in [`firebase/database.rules.json`](firebase/database.rules.json). For Google sign-in, check that `localhost` is listed under Authentication → Settings → Authorized domains.

```bash
pnpm dev
```

With the staging settings, open `http://<name>.localhost:3000`, with a name of your own in lowercase letters, digits and hyphens, and choose **Start with sample data**. No password is needed. With your own Firebase project, open `http://localhost:3000` and sign up.

To look at the components without any setup, run `pnpm storybook`. To run the checks, use `pnpm lint`, `pnpm tsc` and the tests below. Plain `pnpm test` also runs the Storybook tests, which need a browser: `pnpm exec playwright install chromium`.

```bash
pnpm exec vitest run --project node --project hooks --project components
```

## License

[MIT](LICENSE). The components in `src/components/ui/` are adapted from [shadcn/ui](https://github.com/shadcn-ui/ui), under [its own MIT license](src/components/ui/LICENSE), copied from [the original](https://github.com/shadcn-ui/ui/blob/main/LICENSE.md).
