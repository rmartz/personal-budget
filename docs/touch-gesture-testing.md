---
type: Guide
title: Testing touch gestures
description: How to try a swipe-to-reveal row (SwipeReveal, SwipeRevealRow) and other touch-only behaviour in the running app, in the built-in browser's mobile preset, a Playwright script or the iOS Simulator, since a plain desktop browser has a fine pointer.
resource: src/components/swipe-reveal/SwipeReveal/use-swipe-gesture.ts
tags:
  [
    testing,
    uat,
    touch,
    swipe,
    mobile,
    ios-simulator,
    swipereveal,
    swiperevealrow,
  ]
---

# Testing touch gestures

`SwipeReveal`, `SwipeRevealRow` (a table row's swipe) and `HIDDEN_ON_TOUCH_SCREENS` act only
on a coarse pointer (`pointer: coarse`). A desktop browser at a phone width still has a fine
pointer, so it shows the rows' own Edit and Delete buttons and never opens a row by swiping.
Their unit tests stub the media query; to try the gesture in the running app, use the built-in
browser's mobile preset, a touch device or the iOS Simulator.

## In the built-in browser

The Claude desktop app's built-in browser, at its `mobile` preset (`resize_window`), emulates
a coarse pointer, so the touch layout shows. Its mouse drag doesn't send touch pointer events,
so open a row by dispatching them on one of its cells from the page's script:

```js
const cell = document.querySelector("[data-swipe-row]").cells[1];
const send = (type, x) =>
  cell.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      clientX: x,
      clientY: 100,
      pointerId: 7,
      pointerType: "touch",
    }),
  );
send("pointerdown", 300);
send("pointermove", 250);
send("pointermove", 120);
send("pointerup", 120);
```

For a list row, use `[data-swipe-content]`'s child in place of the cell. Then tap the revealed
buttons with an ordinary click. Reset the preset to `desktop` when you're done.

- While the pane is hidden its animations run slowly, so wait about 3 seconds after a swipe
  before tapping a revealed button. A tap that lands before the buttons have slid into place
  hits the row and closes it.
- Claude in Chrome can't stand in for the preset: its window won't go narrower than about
  800px and it reports a fine pointer, so the swipe buttons never show there.
- To see rows that must not swipe: a starting balance comes from Add ledger → Advanced →
  Starting balances, and goal-transfer rows from editing a funded goal and changing its
  Ledger.

## In a Playwright script

A script can swipe for real, and record it (`recordVideo`). Open the page in a Chromium context
with `hasTouch: true` and `isMobile: true`, then send `Input.dispatchTouchEvent` through a CDP
session (`context.newCDPSession(page)`): a `touchStart`, about 14 `touchMove`s some 20 ms apart,
and a `touchEnd`. Tap a revealed button by its coordinates: it is hidden from screen readers, so
`getByRole` doesn't find it.

To drag a Budget or Goal by its handle, hold for about 300 ms after the `touchStart`, send the
`touchMove`s about 60 ms apart, and wait about 500 ms before the `touchEnd`.

## In the iOS Simulator

Open the local app (`http://<name>.localhost:<port>`, see
[Staging Test Accounts](staging-test-accounts.md#local-test-users)) in Safari on the simulator,
and wait about a second after the page loads so React has hydrated.

- A simulator `swipe` gesture doesn't open a row: it is too fast and too sparse for the
  pointer events `SwipeReveal` reads.
- A one-finger drag that does: a `touch_path` from the row's right side leftwards, with at
  least five points 20–40 ms apart. Start more than 10 points in from the screen's edge, or
  the simulator sends a system edge gesture.
