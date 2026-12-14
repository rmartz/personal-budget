import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NumberInputScrollGuard } from "./NumberInputScrollGuard";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderInput(props: React.ComponentPropsWithoutRef<"input"> = {}) {
  render(
    <>
      <NumberInputScrollGuard />
      <input aria-label="Amount" type="number" {...props} />
    </>,
  );
  return screen.getByLabelText<HTMLInputElement>("Amount");
}

// The test DOM never steps a value on scroll, so these check the read-only
// state that stops browsers from doing it.
describe("NumberInputScrollGuard", () => {
  it("makes a number input read-only while the browser handles a scroll", () => {
    const input = renderInput();
    fireEvent.wheel(input);
    expect(input.readOnly).toBe(true);
  });

  it("makes it editable again afterwards", () => {
    const input = renderInput();
    fireEvent.wheel(input);
    vi.runAllTimers();
    expect(input.readOnly).toBe(false);
  });

  it("makes it editable again after several scrolls in a row", () => {
    const input = renderInput();
    fireEvent.wheel(input);
    fireEvent.wheel(input);
    vi.runAllTimers();
    expect(input.readOnly).toBe(false);
  });

  it("lets the page scroll", () => {
    // False if something prevented the scroll.
    expect(fireEvent.wheel(renderInput())).toBe(true);
  });

  it("leaves a read-only input read-only", () => {
    const input = renderInput({ readOnly: true });
    fireEvent.wheel(input);
    vi.runAllTimers();
    expect(input.readOnly).toBe(true);
  });

  it("leaves other inputs alone", () => {
    const input = renderInput({ type: "text" });
    fireEvent.wheel(input);
    expect(input.readOnly).toBe(false);
  });

  it("stops once it is removed", () => {
    const input = renderInput();
    cleanup();
    document.body.append(input);
    fireEvent.wheel(input);
    input.remove();
    expect(input.readOnly).toBe(false);
  });
});
