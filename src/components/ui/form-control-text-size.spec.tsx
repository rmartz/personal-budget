import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

afterEach(cleanup);

// iOS Safari zooms in when a field under 16px takes focus. ESLint ignores
// ui/, so local/no-small-form-text can't see these primitives: this pins them.
// Any font-size class, behind any variant: text-sm, md:text-xs, text-sm!,
// text-sm/6, text-[13px], max-[900px]:text-sm.
const FONT_SIZE = /^(?:\S*:)?!?text-(?:xs|sm|base|lg|[2-9]?xl|\[[^\]]+\])(?:\/\S+)?!?$/;

function fontSizeClasses(element: Element): string[] {
  return element.className
    .split(/\s+/)
    .filter((token) => FONT_SIZE.test(token));
}

describe.each([
  ["Input", () => <Input aria-label="field" />],
  ["Select", () => <Select aria-label="field" />],
  ["Textarea", () => <Textarea aria-label="field" />],
])("%s text size", (_name, renderControl) => {
  it("is 16px on touch screens and 14px only with a mouse or trackpad", () => {
    const { getByLabelText } = render(renderControl());
    expect(fontSizeClasses(getByLabelText("field"))).toEqual([
      "text-base",
      "pointer-fine:text-sm",
    ]);
  });
});
