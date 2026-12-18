import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { DetailBreadcrumb } from "@/components/breadcrumb/DetailBreadcrumb/DetailBreadcrumb";
import { DETAIL_BREADCRUMB_COPY } from "@/components/breadcrumb/DetailBreadcrumb/DetailBreadcrumb.copy";

afterEach(cleanup);

const getNav = () =>
  screen.getByRole("navigation", { name: DETAIL_BREADCRUMB_COPY.navLabel });

describe("DetailBreadcrumb", () => {
  it("links to the parent page, named for where it goes", () => {
    render(<DetailBreadcrumb parentHref="/widgets" parentLabel="Widgets" />);
    const link = screen.getByRole("link", {
      name: DETAIL_BREADCRUMB_COPY.backLabel("Widgets"),
    });
    expect(link.getAttribute("href")).toBe("/widgets");
  });

  it("shows an arrow inside the parent link", () => {
    render(<DetailBreadcrumb parentHref="/widgets" parentLabel="Widgets" />);
    expect(screen.getByRole("link").querySelector("svg")).not.toBeNull();
  });

  it("shows the current page after the parent", () => {
    render(
      <DetailBreadcrumb
        current="Blue Widget"
        parentHref="/widgets"
        parentLabel="Widgets"
      />,
    );
    expect(getNav().textContent).toBe("Widgets / Blue Widget");
  });

  it("shows only the parent when there is no current crumb", () => {
    render(<DetailBreadcrumb parentHref="/widgets" parentLabel="Widgets" />);
    expect(getNav().textContent).toBe("Widgets");
  });

  // jsdom has no layout, so this pins the class that keeps a long name
  // inside a 375px screen (#784).
  it("breaks a long current crumb", () => {
    render(
      <DetailBreadcrumb
        current="Blue Widget"
        parentHref="/widgets"
        parentLabel="Widgets"
      />,
    );
    expect(screen.getByText("Blue Widget").className).toContain(
      "wrap-anywhere",
    );
  });
});
