import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NoteSlot } from "@/components/note-slot/NoteSlot/NoteSlot";

// jsdom lays nothing out, so each note says its own height, and the observer
// is driven by hand.
const observers: (() => void)[] = [];

class FakeResizeObserver {
  constructor(private readonly callback: () => void) {}
  observe() {
    observers.push(this.callback);
  }
  disconnect() {
    observers.splice(observers.indexOf(this.callback), 1);
  }
}

function contentHeight(element: HTMLElement): number {
  return Array.from(element.children).reduce(
    (sum, child) => sum + Number((child as HTMLElement).dataset["height"] ?? 0),
    0,
  );
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(
    function (this: HTMLElement) {
      return contentHeight(this);
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  observers.length = 0;
});

function resize() {
  act(() => {
    for (const observer of observers) observer();
  });
}

function slotOf(container: HTMLElement): HTMLElement {
  const slot = container.firstElementChild;
  if (!(slot instanceof HTMLElement)) throw new Error("no slot");
  return slot;
}

describe("NoteSlot", () => {
  it("shows its note", () => {
    const { getByText } = render(
      <NoteSlot>
        <p data-height="20">Supermarket will be $150.00 over.</p>
      </NoteSlot>,
    );
    expect(getByText("Supermarket will be $150.00 over.")).toBeDefined();
  });

  it("holds a note's height once the note goes", () => {
    const { container, rerender } = render(
      <NoteSlot>
        <p data-height="36">Note</p>
      </NoteSlot>,
    );
    rerender(<NoteSlot />);
    resize();
    expect(slotOf(container).style.minHeight).toBe("36px");
  });

  it("grows to a taller note", () => {
    const { container, rerender } = render(
      <NoteSlot>
        <p data-height="16">Short</p>
      </NoteSlot>,
    );
    rerender(
      <NoteSlot>
        <p data-height="48">Long</p>
      </NoteSlot>,
    );
    resize();
    expect(slotOf(container).style.minHeight).toBe("48px");
  });

  it("holds a note that appears without the browser reporting a resize", () => {
    vi.stubGlobal("ResizeObserver", undefined);
    const { container, rerender } = render(<NoteSlot />);
    rerender(
      <NoteSlot>
        <p data-height="24">Note</p>
      </NoteSlot>,
    );
    rerender(<NoteSlot />);
    expect(slotOf(container).style.minHeight).toBe("24px");
  });

  it("holds no height before any note shows", () => {
    const { container } = render(<NoteSlot />);
    expect(slotOf(container).style.minHeight).toBe("");
  });

  it("holds nothing in a slot shown afresh, as a reopened dialog's is", () => {
    const { unmount } = render(
      <NoteSlot>
        <p data-height="36">Note</p>
      </NoteSlot>,
    );
    unmount();
    const { container } = render(<NoteSlot />);
    expect(slotOf(container).style.minHeight).toBe("");
  });
});
