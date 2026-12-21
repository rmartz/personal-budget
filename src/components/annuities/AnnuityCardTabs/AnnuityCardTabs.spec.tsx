import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  AnnuityCardTabs,
  type AnnuityCardTabsProps,
} from "@/components/annuities/AnnuityCardTabs";
import {
  ANNUITY_CARD_COPY,
  ANNUITY_LIST_COPY,
} from "@/components/annuities/copy";
import {
  type Annuity,
  AnnuityMonthlyMode,
} from "@/lib/firebase/schema/annuities";

function makeAnnuity(overrides: Partial<Annuity> = {}): Annuity {
  return {
    durationMonths: undefined,
    id: "webflix",
    monthlyAmount: 15.49,
    monthlyMode: AnnuityMonthlyMode.Flat,
    name: "Webflix",
    startDate: new Date(2024, 0, 1),
    ...overrides,
  };
}

const phonePlan = makeAnnuity({
  durationMonths: 12,
  id: "phone-plan",
  name: "Phone Plan",
  startDate: new Date(2020, 0, 1),
});

const selectPhonePlan = ANNUITY_CARD_COPY.selectAriaLabel("Phone Plan");

function renderTabs(overrides: Partial<AnnuityCardTabsProps> = {}) {
  return render(
    <AnnuityCardTabs
      activeAnnuities={[makeAnnuity()]}
      finishedAnnuities={[phonePlan]}
      tab="active"
      onTabChange={vi.fn()}
      onSelect={vi.fn()}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
      {...overrides}
    />,
  );
}

afterEach(cleanup);

describe("AnnuityCardTabs", () => {
  it("counts each tab's annuities", () => {
    renderTabs();
    expect(
      screen.getByRole("tab", { name: ANNUITY_LIST_COPY.finishedTab(1) }),
    ).toBeDefined();
  });

  it("leaves finished annuities off the active tab", () => {
    renderTabs();
    expect(screen.queryByRole("button", { name: selectPhonePlan })).toBeNull();
  });

  it("shows finished annuities on the finished tab", () => {
    renderTabs({ tab: "finished" });
    expect(screen.getByRole("button", { name: selectPhonePlan })).toBeDefined();
  });

  it("asks for the finished tab when it is chosen", () => {
    const onTabChange = vi.fn();
    renderTabs({ onTabChange });
    fireEvent.click(
      screen.getByRole("tab", { name: ANNUITY_LIST_COPY.finishedTab(1) }),
    );
    expect(onTabChange).toHaveBeenCalledWith("finished");
  });

  it("says when no annuity has finished", () => {
    renderTabs({ finishedAnnuities: [], tab: "finished" });
    expect(
      screen.getByText(ANNUITY_LIST_COPY.finishedEmptyMessage),
    ).toBeDefined();
  });

  it("says when every annuity has finished", () => {
    renderTabs({ activeAnnuities: [] });
    expect(
      screen.getByText(ANNUITY_LIST_COPY.activeEmptyMessage),
    ).toBeDefined();
  });
});
