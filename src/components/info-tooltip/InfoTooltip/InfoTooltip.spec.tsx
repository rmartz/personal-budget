import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { InfoTooltip } from "@/components/info-tooltip/InfoTooltip/InfoTooltip";
import { DialogPopup, DialogPortal, DialogRoot } from "@/components/ui/dialog";

afterEach(cleanup);

const LABEL = "Change this month";

// Base UI gives the popup no tooltip role, so find it by its slot.
const popupText = () =>
  document.querySelector('[data-slot="tooltip-content"]')?.textContent;

// A tap: a touch pointerdown, then the click it produces, which may not say
// which pointer made it.
async function tap(element: HTMLElement) {
  await act(async () => {
    fireEvent.pointerDown(element, { pointerType: "touch" });
    fireEvent.click(element);
    await Promise.resolve();
  });
}

function renderTooltip() {
  render(<InfoTooltip label={LABEL}>(+$1,500.00)</InfoTooltip>);
  return screen.getByRole("button");
}

describe("InfoTooltip", () => {
  it("gives screen readers the label as part of the text", () => {
    expect(renderTooltip().textContent).toContain(LABEL);
  });

  it("shows an info icon as a cue that there is more information", () => {
    expect(renderTooltip().querySelector("svg")).not.toBeNull();
  });

  it("is closed until the text is used", () => {
    renderTooltip();
    expect(popupText()).toBeUndefined();
  });

  it("opens at once on hover", async () => {
    const trigger = renderTooltip();
    await act(async () => {
      fireEvent.pointerEnter(trigger, { pointerType: "mouse" });
      fireEvent.mouseEnter(trigger);
      fireEvent.mouseMove(trigger);
      // Far less than Base UI's 600ms default hover delay.
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(popupText()).toBe(LABEL);
  });

  it("opens on keyboard focus", async () => {
    const trigger = renderTooltip();
    await act(async () => {
      trigger.focus();
      await Promise.resolve();
    });
    expect(popupText()).toBe(LABEL);
  });

  it("opens on tap, where there is no hover", async () => {
    const trigger = renderTooltip();
    await tap(trigger);
    expect(popupText()).toBe(LABEL);
  });

  it("closes on a second tap", async () => {
    const trigger = renderTooltip();
    await tap(trigger);
    await tap(trigger);
    expect(popupText()).toBeUndefined();
  });

  it("shows the info icon by default", () => {
    expect(renderTooltip().querySelector('[data-icon="info"]')).not.toBeNull();
  });

  describe("warning form", () => {
    function renderWarning() {
      render(<InfoTooltip label={LABEL} variant="warning" />);
      return screen.getByRole("button");
    }

    it("shows the warning triangle as its only cue", () => {
      const icons = Array.from(renderWarning().querySelectorAll("svg"));
      expect(icons.map((icon) => icon.getAttribute("data-icon"))).toEqual([
        "warning",
      ]);
    });

    it("opens on keyboard focus", async () => {
      const trigger = renderWarning();
      await act(async () => {
        trigger.focus();
        await Promise.resolve();
      });
      expect(popupText()).toBe(LABEL);
    });

    it("opens on tap", async () => {
      const trigger = renderWarning();
      await tap(trigger);
      expect(popupText()).toBe(LABEL);
    });
  });

  it("opens on tap inside a link, without following it", async () => {
    render(
      <a href="/goals/trip/purchase">
        <InfoTooltip label={LABEL}>Term</InfoTooltip>
      </a>,
    );
    const trigger = screen.getByRole("button");
    const click = createEvent.click(trigger);
    await act(async () => {
      fireEvent.pointerDown(trigger, { pointerType: "touch" });
      fireEvent(trigger, click);
      await Promise.resolve();
    });
    expect(click.defaultPrevented).toBe(true);
    expect(popupText()).toBe(LABEL);
  });

  it("stays open when clicked with a mouse", async () => {
    const trigger = renderTooltip();
    await act(async () => {
      fireEvent.pointerDown(trigger, { pointerType: "mouse" });
      fireEvent.click(trigger);
      fireEvent.pointerDown(trigger, { pointerType: "mouse" });
      fireEvent.click(trigger);
      await Promise.resolve();
    });
    expect(popupText()).toBe(LABEL);
  });

  describe("in a dialog, open on hover with focus in a field", () => {
    async function renderInDialog() {
      const onOpenChange = vi.fn();
      render(
        <DialogRoot open onOpenChange={onOpenChange}>
          <DialogPortal>
            <DialogPopup>
              <input />
              <InfoTooltip label={LABEL}>Term</InfoTooltip>
            </DialogPopup>
          </DialogPortal>
        </DialogRoot>,
      );
      const input = screen.getByRole("textbox");
      await act(async () => {
        input.focus();
        const trigger = screen.getByText("Term");
        fireEvent.mouseEnter(trigger);
        fireEvent.mouseMove(trigger);
        await new Promise((resolve) => setTimeout(resolve, 20));
      });
      return { input, onOpenChange };
    }

    async function press(element: HTMLElement, init: KeyboardEventInit) {
      const event = createEvent.keyDown(element, init);
      await act(async () => {
        fireEvent(element, event);
        await Promise.resolve();
      });
      return event;
    }

    const pressEscape = (element: HTMLElement) =>
      press(element, { key: "Escape" });

    it("closes only the tooltip on Escape", async () => {
      const { input, onOpenChange } = await renderInDialog();
      expect(popupText()).toBe(LABEL);
      await pressEscape(input);
      expect(popupText()).toBeUndefined();
      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it("stops the browser acting on that Escape", async () => {
      const { input } = await renderInDialog();
      expect((await pressEscape(input)).defaultPrevented).toBe(true);
    });

    it("stays open on the Escape that cancels text composition", async () => {
      const { input } = await renderInDialog();
      await press(input, { isComposing: true, key: "Escape" });
      expect(popupText()).toBe(LABEL);
    });

    it("leaves the next Escape to the dialog", async () => {
      const { input, onOpenChange } = await renderInDialog();
      await pressEscape(input);
      await pressEscape(input);
      expect(onOpenChange).toHaveBeenCalledOnce();
    });
  });
});
