# App Routes and Pages

Pages, layouts and API routes (Next.js App Router). A page is UI: before changing what it
renders, read [`src/components/AGENTS.md`](../components/AGENTS.md), whose rules (copy files,
tooltips, create buttons, form fields, JSX) apply to pages as much as to components. The general
code rules in [`src/AGENTS.md`](../AGENTS.md) apply as well.

- Default exports are allowed only for Next.js special route files (pages, layouts and the like);
  everything else uses named exports (see [`src/AGENTS.md`](../AGENTS.md#modules-and-exports)).
- Client code calls the app's `/api` through `fetchApi`, never `fetch` (see
  [`src/AGENTS.md`](../AGENTS.md#code-conventions)).

## Page Width

- Wrap a full-width page in `PageContainer` (`src/components/app-shell/PageContainer/`), so
  every page's breadcrumb and heading start at the same left edge. Setting its width by hand
  (`max-w-5xl`) is ESLint-blocked. The rule can't see a page with no width at all, so check for
  one. Pages that are narrower on purpose (Goals, Accounts, Bills, Profile, the legal pages) set their own
  width.
