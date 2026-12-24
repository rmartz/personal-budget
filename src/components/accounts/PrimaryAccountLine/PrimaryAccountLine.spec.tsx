import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  PRIMARY_ACCOUNT_LINE_COPY as COPY,
  PrimaryAccountLine,
  type PrimaryAccountLineProps,
} from "@/components/accounts/PrimaryAccountLine";

afterEach(cleanup);

function renderLine(props: Partial<PrimaryAccountLineProps> = {}) {
  const onPrimaryAccountChange = vi.fn(() => Promise.resolve());
  const onChange = vi.fn();
  render(
    <PrimaryAccountLine
      accountId="thrift"
      accountName="Thrift Checking"
      inferred
      onChange={onChange}
      onPrimaryAccountChange={onPrimaryAccountChange}
      showsControls
      {...props}
    />,
  );
  return { onChange, onPrimaryAccountChange };
}

describe("PrimaryAccountLine", () => {
  it("explains what Primary means", () => {
    renderLine();
    expect(screen.getByText(COPY.primaryHint)).toBeDefined();
  });

  it("says Reconcile picked it", () => {
    renderLine();
    expect(screen.getByText(COPY.dynamicHint)).toBeDefined();
  });

  it("doesn't say Reconcile picked a pinned one", () => {
    renderLine({ inferred: false });
    expect(screen.queryByText(COPY.dynamicHint)).toBeNull();
  });

  it("pins the account Reconcile picked", () => {
    const { onPrimaryAccountChange } = renderLine();
    fireEvent.click(
      screen.getByRole("button", {
        name: COPY.pinAriaLabel({ name: "Thrift Checking" }),
      }),
    );
    expect(onPrimaryAccountChange).toHaveBeenCalledWith("thrift");
  });

  it("unpins a pinned one, handing the pick back to Reconcile", () => {
    const { onPrimaryAccountChange } = renderLine({ inferred: false });
    fireEvent.click(screen.getByRole("button", { name: COPY.unpinAriaLabel }));
    expect(onPrimaryAccountChange).toHaveBeenCalledWith(undefined);
  });

  it("opens the choice from Change", () => {
    const { onChange } = renderLine();
    fireEvent.click(screen.getByRole("button", { name: COPY.changeAriaLabel }));
    expect(onChange).toHaveBeenCalledOnce();
  });

  it("still explains Primary without its controls", () => {
    renderLine({ showsControls: false });
    expect(screen.getByText(COPY.primaryHint)).toBeDefined();
  });

  it("offers no Change without its controls", () => {
    renderLine({ showsControls: false });
    expect(
      screen.queryByRole("button", { name: COPY.changeAriaLabel }),
    ).toBeNull();
  });

  it("offers no Pin without its controls", () => {
    renderLine({ showsControls: false });
    expect(
      screen.queryByRole("button", {
        name: COPY.pinAriaLabel({ name: "Thrift Checking" }),
      }),
    ).toBeNull();
  });

  it("says when pinning couldn't be saved", async () => {
    renderLine({
      onPrimaryAccountChange: () => Promise.reject(new Error("offline")),
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: COPY.pinAriaLabel({ name: "Thrift Checking" }),
      }),
    );
    expect((await screen.findByRole("alert")).textContent).toBe(
      COPY.saveFailed,
    );
  });
});
