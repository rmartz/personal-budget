---
type: Guide
title: Writing docs agents can find
description: How to add or change a page under docs/ — the OKF frontmatter and index rules the checks enforce, and how to title, link and place an answer so the person with the question finds it before they start.
tags: [documentation, okf, conventions, agents]
---

# Writing docs agents can find

Why the docs exist, and the duty to read them before a task, is the Documentation Loop in the
[root `AGENTS.md`](../AGENTS.md#documentation-loop). This page is how to write them.

## Format

- Pages follow the [Open Knowledge Format (OKF)](https://github.com/GoogleCloudPlatform/knowledge-catalog/blob/main/okf/SPEC.md):
  every page begins with a YAML frontmatter block whose only required key is `type` (from the
  vocabulary in [`index.md`](index.md): `Schema`, `Reference`, `Guide`, `Design`), plus the
  recommended `title`, `description`, `resource` (path to the asset the page documents), and
  `tags`. The reserved files `index.md` and `log.md` carry **no** frontmatter (they are
  navigation / append-only logs) and are exempt. This repo's conventions:
  [Open Knowledge Format](open-knowledge-format.md).
- **`docs/` must stay navigable from `index.md`.** Every directory that holds docs has an
  `index.md`; every non-reserved page is linked from the `index.md` in its own directory; and
  every subdirectory's `index.md` is linked from its parent's `index.md`, so a reader can walk
  `docs/index.md → sub/index.md → sub/page.md`. A new page gets its frontmatter and a listing
  entry in the enclosing `index.md`.
- Both rules are enforced in CI by the `rmartz/repo-hygiene-action` action
  (`.github/workflows/repo-hygiene.yml`): the `okf` check validates frontmatter and the
  `okf-index` check validates index reachability, configured in `.repo-hygiene.yml`. Because
  every `.md` under `docs/` is a page to those checks, directives about docs live here and in
  the root `AGENTS.md`, never in a `docs/AGENTS.md`.
- **No link may dangle, anywhere in the repo.** The `docs-links` check fails on a relative link,
  in any tracked `.md` file, to a file that doesn't exist or to a `#anchor` with no matching
  heading. Moving or deleting a page, or renaming a heading, fails CI wherever it was linked:
  fix each link it names, or link a page that still answers the question.
- **Markdown outside `docs/` is linked from [`index.md`](index.md)**, as `AGENTS.md`,
  `ARCHITECTURE.md` and `CONTRIBUTING.md` are. Three kinds need no link:
  - `README.md` is the repo's landing page.
  - Every `CLAUDE.md` is a bare `@AGENTS.md` wrapper.
  - A nested `AGENTS.md` is listed in the root `AGENTS.md` directive map instead.
- `scripts/docs-reachability.spec.ts` checks the rule above. It also fails when `docs-links`
  doesn't scan a `.md` file, or when CI stops running these checks. A new top-level folder
  with a `.md` file, or a new `.md` file at the repo root, needs a line in the `docs-links`
  `roots` in `.repo-hygiene.yml`.
- `pnpm docs:validate` runs all of these locally: repo-hygiene's `okf`, `okf-index` and
  `docs-links` checks, then the reachability spec. `pnpm agents:validate` runs the checks on
  `AGENTS.md` and `CLAUDE.md` files: `md-pairing`, the `next dev` block check and the
  directive-map spec.

## Making answers findable

The checks prove a page is linked; they can't prove that the person with the question will find
it.

- Write a page's `title` and `description`, and its line in `index.md`, as the questions it
  answers, in the words someone would search for before they know the answer ("how a lost
  sign-in is restored", not "auth notes").
- Link a page from where its question comes up: the `AGENTS.md` of the directory whose code
  raises it, a neighbouring page, or a comment at that code.
- When the answer lives in code or config, a short page or index entry that says what it is and
  points at the file is enough; don't copy the code into prose.
- When an existing page buries an answer (under a title that doesn't name it, or deep in an
  unrelated page), move it or split it out rather than adding another pointer to a place no one
  looks.
- Keep documentation in sync with the code — outdated docs are worse than no docs. A PR that
  makes a page wrong fixes the page.
