import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

afterEach(cleanup);

// iOS Safari zooms in when a field under 16px takes focus. ESLint ignores
// ui/, so local/no-small-form-text can't see these primitives: this pins them.
function classTokens(element: Element): string[] {
  return element.className.split(/\s+/);
}

describe.each([
  ["Input", () => <Input aria-label="field" />],
  ["Select", () => <Select aria-label="field" />],
  ["Textarea", () => <Textarea aria-label="field" />],
])("%s text size", (_name, renderControl) => {
  it("is 16px on phones", () => {
    const { getByLabelText } = render(renderControl());
    const tokens = classTokens(getByLabelText("field"));
    expect(tokens).toContain("text-base");
    expect(tokens.filter((t) => /^text-(xs|sm)$/.test(t))).toEqual([]);
  });

  it("drops to 14px from the md breakpoint", () => {
    const { getByLabelText } = render(renderControl());
    expect(classTokens(getByLabelText("field"))).toContain("md:text-sm");
  });
});
