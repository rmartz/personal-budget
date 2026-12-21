import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ONE_OFF_DEPOSIT_FIELD_COPY as COPY,
  OneOffDepositField,
} from "@/components/ledger-transactions/OneOffDepositField";

afterEach(cleanup);

describe("OneOffDepositField", () => {
  it("shows the mark as checked", () => {
    render(<OneOffDepositField checked onCheckedChange={vi.fn()} />);
    expect(screen.getByLabelText<HTMLInputElement>(COPY.label).checked).toBe(
      true,
    );
  });

  it("reports a click", () => {
    const onCheckedChange = vi.fn();
    render(
      <OneOffDepositField checked={false} onCheckedChange={onCheckedChange} />,
    );
    fireEvent.click(screen.getByLabelText(COPY.label));
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it("explains what the mark does", () => {
    render(<OneOffDepositField checked={false} onCheckedChange={vi.fn()} />);
    expect(screen.getByText(COPY.hint)).toBeDefined();
  });
});
