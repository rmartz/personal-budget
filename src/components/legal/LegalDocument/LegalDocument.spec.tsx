import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  LegalDocument,
  type LegalSection,
} from "@/components/legal/LegalDocument/LegalDocument";

afterEach(cleanup);

function renderDocument(section: LegalSection) {
  render(
    <LegalDocument
      lastUpdated="Last updated January 1, 2026"
      sections={[section]}
      summary="A summary."
      title="Sample Document"
    />,
  );
}

describe("LegalDocument", () => {
  it("titles the page with its one top-level heading", () => {
    renderDocument({ heading: "Rules", paragraphs: ["Be kind."] });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Sample Document",
    );
  });

  it("puts each section under a second-level heading", () => {
    renderDocument({ heading: "Rules", paragraphs: ["Be kind."] });
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("Rules");
  });

  it("lists a section's items", () => {
    renderDocument({
      heading: "Rules",
      items: ["One", "Two"],
      paragraphs: ["All of:"],
    });
    expect(
      screen.getAllByRole("listitem").map((item) => item.textContent),
    ).toEqual(["One", "Two"]);
  });

  it("renders no list for a section without items", () => {
    renderDocument({ heading: "Rules", paragraphs: ["Be kind."] });
    expect(screen.queryByRole("list")).toBeNull();
  });
});
