---
type: Guide
title: Testing touch gestures
description: How to try a swipe-to-reveal row (SwipeReveal) and other touch-only behaviour in the running app, since a desktop browser can't emulate a coarse pointer, and the iOS Simulator drag that opens a row.
resource: src/components/swipe-reveal/SwipeReveal/SwipeReveal.tsx
tags: [testing, uat, touch, swipe, mobile, ios-simulator, swipereveal]
---

# Testing touch gestures

`SwipeReveal` and `HIDDEN_ON_TOUCH_SCREENS` act only on a coarse pointer (`pointer: coarse`).
A desktop browser at a phone width still has a fine pointer, so it shows the rows' own Edit and
Delete buttons and never opens a row by swiping. Its unit tests stub the media query; to try
the gesture in the running app, use a touch device or the iOS Simulator.

## In the iOS Simulator

Open the local app (`http://<name>.localhost:<port>`, see
[Staging Test Accounts](staging-test-accounts.md#local-test-users)) in Safari on the simulator,
and wait about a second after the page loads so React has hydrated.

- A simulator `swipe` gesture doesn't open a row: it is too fast and too sparse for the
  pointer events `SwipeReveal` reads.
- A one-finger drag that does: a `touch_path` from the row's right side leftwards, with at
  least five points 20–40 ms apart. Start more than 10 points in from the screen's edge, or
  the simulator sends a system edge gesture.
