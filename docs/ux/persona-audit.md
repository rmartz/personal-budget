---
type: Design
title: Persona Audit Plan
description: Three agents model a new, a casual and an advanced user, walk the use cases in the running app and log friction against the UX guidelines.
tags: [ux, audit, personas, agents]
---

# Persona Audit Plan

A UX audit run by agents that each model one kind of user. They walk the [use cases](use-cases.md) in the running app and log where it breaks the [UX and Copy Guidelines](guidelines.md) or simply gets in the way.

**Status:** a trial run (the Casual persona on use case 2) was done on 2026-12-23. The full run needs the owner's explicit go (see [Scale and opt-in](#scale-and-opt-in)).

## Personas

| Persona  | Who they are                                                                                      | Use cases (proposed) |
| -------- | ------------------------------------------------------------------------------------------------- | -------------------- |
| New      | Knows no budgeting jargon. This is their first visit.                                             | 1, 5, 6              |
| Casual   | Checks in once a month on a phone and skims.                                                      | 2, 3, 4, 6           |
| Advanced | Has several Accounts and Investments with per-Holding settlement Accounts: the owner's own setup. | 3, 4, 7, 8, 9, 10    |

## Method

- One agent per persona, each signed in as its own `<name>.localhost` staging test user (see [Local test users](../staging-test-accounts.md#local-test-users)).
- Each agent drives the running app in a browser. It does not read the code.
- Each walks its use cases and judges the app against the guidelines.
- **Scope:** check every page the use case's path touches. Findings off that path are allowed, but mark them as off-path.
- On every page it visits, each agent also checks (see [Page layout](guidelines.md#page-layout)):
  - **Consistency:** the same element looks or behaves differently from one page to another.
  - **Layout:** cards not sized to their content, such as a small card paired beside a much larger one.
  - **Order:** whether the page opens with a summary and then runs from basic to nuanced for the persona's use case.
  - **Affordance/discoverability:** controls that don't look tappable, and primary actions that are hidden.
- **Dev artifacts:** the app runs under `next dev`, so ignore the Next.js dev badge and the delay while a route compiles on its first visit. Warm up the routes the path touches before timing anything.

## Output

A friction log, one entry per finding:

- the use case and step;
- what the persona expected;
- what they saw;
- whether it is on the use case's path or off-path;
- category: **flow** (getting through the use case), **copy**, **layout** (card sizing, page order), **consistency** (between pages) or **affordance/discoverability**;
- severity: **blocker**, **confusing** or **polish**. Usually:
  - **confusing** for a page order that hides what the persona came for;
  - **confusing** for a misleading path that wastes taps but lets the persona recover;
  - **confusing** for mobile overflow that hides data;
  - **polish** for mismatched cards or a cross-page inconsistency, unless it changes what an element does;
- the guideline it breaks, if any;
- a screenshot saved to the log's folder, or a written description of what the screen showed when the agent can't save one. A subagent can't hand screenshots back to its parent, so a description is accepted.

Log outages and lost steps (the server stopped, a page failed to load, a step had to be redone) in a separate section of the log, not as findings.

Each run's logs are files in a dated folder, `persona-audit-<yyyy-mm-dd>/` (proposed). It sits outside the repo, in the notes folder the coordinator session shares with the sessions it starts. Each persona gets one `<persona>.md`, with its screenshots beside it.

## Triage

The coordinator session dedupes the findings across personas and files issues for them.

## Scale and opt-in

Three agents, one per persona. It runs as a multi-agent workflow, so it needs the owner's explicit go before it starts.

## Open questions

- **The persona-to-use-case mapping and the log location** above are proposed defaults, not yet confirmed by the owner.
