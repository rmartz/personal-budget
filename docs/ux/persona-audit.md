---
type: Design
title: Persona Audit Plan
description: Three agents model a new, a casual and an advanced user, walk the use cases in the running app and log friction against the UX guidelines.
tags: [ux, audit, personas, agents]
---

# Persona Audit Plan

A UX audit run by agents that each model one kind of user. They walk the [use cases](use-cases.md) in the running app and log where it breaks the [UX and Copy Guidelines](guidelines.md) or simply gets in the way.

**Status:** planned, not yet run. Running it needs the owner's explicit go (see [Scale and opt-in](#scale-and-opt-in)).

## Personas

| Persona  | Who they are                                                                                      |
| -------- | ------------------------------------------------------------------------------------------------- |
| New      | Knows no budgeting jargon. This is their first visit.                                             |
| Casual   | Checks in once a month on a phone and skims.                                                      |
| Advanced | Has several Accounts and Investments with per-Holding settlement Accounts: the owner's own setup. |

## Method

- One agent per persona, each signed in as its own `<name>.localhost` staging test user (see [Local test users](../staging-test-accounts.md#local-test-users)).
- Each agent drives the running app in a browser. It does not read the code.
- Each walks the use cases that fit its persona and judges the app against the guidelines.
- On every page it visits, each agent also checks (see [Page layout](guidelines.md#page-layout)):
  - **Consistency:** the same element looks or behaves differently from one page to another.
  - **Layout:** cards not sized to their content, such as a small card paired beside a much larger one.
  - **Order:** whether the page opens with a summary and then runs from basic to nuanced for the persona's use case.

## Output

A friction log, one entry per finding:

- the use case and step;
- what the persona expected;
- what they saw;
- category: **flow** (getting through the use case), **copy**, **layout** (card sizing, page order) or **consistency** (between pages);
- severity: **blocker**, **confusing** or **polish**. A page order that hides what the persona came for is usually **confusing**; mismatched cards or a cross-page inconsistency is usually **polish**, unless it changes what an element does;
- the guideline it breaks, if any;
- a screenshot.

## Triage

The coordinator session dedupes the findings across personas and files issues for them.

## Scale and opt-in

Three agents, one per persona. It runs as a multi-agent workflow, so it needs the owner's explicit go before it starts.

## Open questions

- **Which use cases each persona walks.** "The use cases that fit its persona" is left to each agent. A fixed mapping (for example, the Casual persona on 2, 3 and 6) would make runs comparable.
- **Where the log lives.** The plan doesn't say where friction logs and screenshots are kept before triage.
