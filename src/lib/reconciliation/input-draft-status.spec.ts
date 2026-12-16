import { describe, expect, it } from "vitest";

import {
  draftValues,
  saveStatus,
} from "@/lib/reconciliation/input-draft-status";
import type {
  Draft,
  DraftState,
  InputDraftSnapshot,
  MonthDrafts,
} from "@/lib/reconciliation/input-draft-store";

const MONTH = "2026-12";
const EARLIER = "2026-11";
const CHECKING = "accountBalances/checking";
const SAVINGS = "accountBalances/savings";

function makeDraft(
  value: number | undefined,
  state: DraftState = { status: "pending" },
): Draft {
  return { ...state, edit: 1, value };
}

function makeSnapshot(
  drafts: MonthDrafts,
  savedMonths: string[] = [],
): InputDraftSnapshot {
  return { drafts, savedMonths: new Set(savedMonths) };
}

describe("saveStatus", () => {
  it("is idle with no edits and nothing saved", () => {
    expect(saveStatus(makeSnapshot({}), MONTH)).toBe("idle");
  });

  it("is saving while an edit waits", () => {
    const snapshot = makeSnapshot({ [MONTH]: { [CHECKING]: makeDraft(1500) } });
    expect(saveStatus(snapshot, MONTH)).toBe("saving");
  });

  it("is saving while an edit is being sent", () => {
    const snapshot = makeSnapshot({
      [MONTH]: { [CHECKING]: makeDraft(1500, { status: "saving" }) },
    });
    expect(saveStatus(snapshot, MONTH)).toBe("saving");
  });

  it("is saved once the month has had an edit stored", () => {
    expect(saveStatus(makeSnapshot({}, [MONTH]), MONTH)).toBe("saved");
  });

  it("is idle for a month with nothing saved here", () => {
    expect(saveStatus(makeSnapshot({}, [EARLIER]), MONTH)).toBe("idle");
  });

  it("is failed over a save under way", () => {
    const snapshot = makeSnapshot({
      [MONTH]: {
        [CHECKING]: makeDraft(1500, { status: "failed" }),
        [SAVINGS]: makeDraft(1500, { status: "saving" }),
      },
    });
    expect(saveStatus(snapshot, MONTH)).toBe("failed");
  });

  it("is failed while another month's edit couldn't be stored", () => {
    const snapshot = makeSnapshot({
      [EARLIER]: { [CHECKING]: makeDraft(1500, { status: "failed" }) },
    });
    expect(saveStatus(snapshot, MONTH)).toBe("failed");
  });
});

describe("draftValues", () => {
  it("gives the month's edits by field", () => {
    const snapshot = makeSnapshot({
      [MONTH]: {
        [CHECKING]: makeDraft(1500),
        [SAVINGS]: makeDraft(undefined),
      },
    });
    expect(draftValues(snapshot, MONTH)).toEqual({
      [CHECKING]: 1500,
      [SAVINGS]: undefined,
    });
  });

  it("leaves out other months' edits", () => {
    const snapshot = makeSnapshot({
      [EARLIER]: { [CHECKING]: makeDraft(1500) },
    });
    expect(draftValues(snapshot, MONTH)).toEqual({});
  });
});
