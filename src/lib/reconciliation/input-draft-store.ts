import { todayCalendarDay } from "@/lib/calendar-day";
import {
  batchesByDay,
  patchMadeOn,
} from "@/lib/reconciliation/input-draft-batches";
import {
  type Draft,
  type DraftState,
  type InputDraftSnapshot,
  mapDrafts,
  type SendPatch,
} from "@/lib/reconciliation/input-drafts";
import type {
  InputFieldKey,
  InputValue,
  InputValues,
} from "@/lib/reconciliation/input-fields";
import { MonthClosedError } from "@/lib/reconciliation/month-closed-error";
import type { ReconciliationPatch } from "@/lib/reconciliation/reconciliation-patch";

/** How long typing must pause before the month's edits are sent. */
export const SAVE_DEBOUNCE_MS = 800;

/** How long a field shows that its edit was saved. */
export const SAVED_MARK_MS = 2000;

/**
 * The edits made on /reconcile that the month's stored inputs don't show yet.
 * Each edit is held as a draft over the stored value and sent after typing
 * pauses, or at once on `flush` (blur, month change, page hide). One request
 * carries every waiting field of a month, apart from balances typed on
 * different days (`batchesByDay`). A draft stays shown until the stored
 * inputs catch up with it (`settle`), so nothing flickers back to the old
 * value, and a newer edit of the same field always wins over a late response.
 */
export class InputDraftStore {
  private snapshot: InputDraftSnapshot = {
    drafts: {},
    justSaved: {},
    refusedMonths: new Set(),
  };
  private readonly listeners = new Set<() => void>();
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly markTimers = new Set<ReturnType<typeof setTimeout>>();
  // Months with a request out. A month sends one request at a time, so what is
  // edited meanwhile goes together in the next. `saveInOrder` keeps the order.
  private readonly sending = new Set<string>();
  private edits = 0;

  constructor(
    private readonly send: SendPatch,
    private readonly debounceMs = SAVE_DEBOUNCE_MS,
  ) {}

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): InputDraftSnapshot => this.snapshot;

  /** Records an edit of one field and sends it once typing pauses. */
  edit(month: string, key: InputFieldKey, value: InputValue): void {
    // An amount too large to store would be sent as `null` and clear the field.
    if (typeof value === "number" && !Number.isFinite(value)) return;
    this.edits += 1;
    this.setDrafts(month, {
      ...this.snapshot.drafts[month],
      [key]: {
        day: todayCalendarDay(),
        edit: this.edits,
        status: "pending",
        value,
      },
    });
    this.clearTimer(month);
    this.timers.set(
      month,
      setTimeout(() => {
        this.flush(month);
      }, this.debounceMs),
    );
  }

  /** Sends the waiting edits of `month`, or of every month, now. */
  flush(month?: string, { keepalive = false } = {}): void {
    const months =
      month === undefined ? Object.keys(this.snapshot.drafts) : [month];
    for (const m of months) {
      this.clearTimer(m);
      this.sendWaiting(m, keepalive);
    }
  }

  /** Sends the failed edits of `month`, or of every month, again. */
  retry(only?: string): void {
    for (const [month, drafts] of Object.entries(this.snapshot.drafts)) {
      if (only !== undefined && month !== only) continue;
      if (!Object.values(drafts).some((d) => d.status === "failed")) continue;
      this.setDrafts(
        month,
        mapDrafts(drafts, (draft) =>
          draft.status === "failed" ? { ...draft, status: "pending" } : draft,
        ),
      );
      this.flush(month);
    }
  }

  /**
   * Drops the month's stored drafts that the stored inputs, last written at
   * `updatedAt`, now show.
   */
  settle(month: string, updatedAt: Date | undefined): void {
    const drafts = this.snapshot.drafts[month];
    if (drafts === undefined || updatedAt === undefined) return;
    const caughtUp = new Map(
      Object.entries(drafts)
        .filter(
          ([, draft]) =>
            draft.status === "stored" &&
            draft.storedAt.getTime() <= updatedAt.getTime(),
        )
        .map(([key, draft]) => [key, draft.edit]),
    );
    if (caughtUp.size === 0) return;
    this.setJustSaved(month, {
      ...this.snapshot.justSaved[month],
      ...Object.fromEntries(caughtUp),
    });
    this.setDrafts(
      month,
      Object.fromEntries(
        Object.entries(drafts).filter(([key]) => !caughtUp.has(key)),
      ),
    );
    const timer = setTimeout(() => {
      this.markTimers.delete(timer);
      this.clearMarks(month, caughtUp);
    }, SAVED_MARK_MS);
    this.markTimers.add(timer);
  }

  /** Stops waiting timers; waiting edits stay unsent. */
  dispose(): void {
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
    for (const timer of this.markTimers) clearTimeout(timer);
    this.markTimers.clear();
  }

  // `keepalive` hands over everything unsaved as the page is left: failed
  // edits too, as it is their last chance, and edits being sent, as closing
  // the page cancels their request. Those go on their own, and only if that
  // request didn't store them: a second write would count the balance as
  // entered later than it was (#1210). Otherwise the edits wait for the request
  // out to return. `patchReconciliation` still sends them after the month's
  // earlier requests, except as the page is closed, when nothing can wait
  // (`saveInOrder`). A field edited again and the page closed before its last
  // save returns can then land out of order, which is accepted as rare.
  private sendWaiting(month: string, keepalive: boolean): void {
    if (this.sending.has(month) && !keepalive) return;
    const drafts = this.snapshot.drafts[month] ?? {};
    const waiting = Object.entries(drafts).filter(
      ([, draft]) =>
        draft.status === "pending" || (keepalive && draft.status === "failed"),
    );
    if (keepalive) {
      const resent = Object.entries(drafts).filter(
        ([, draft]) => draft.status === "saving",
      );
      for (const batch of batchesByDay(resent)) {
        this.sendBatch(month, batch, { keepalive, isResent: true });
      }
    }
    const batches = batchesByDay(waiting);
    // A page-leaving send is never waited on, so it doesn't hold the month.
    // Otherwise the later days' edits wait for the first request to return.
    for (const batch of keepalive ? batches : batches.slice(0, 1)) {
      this.sendBatch(month, batch, { keepalive });
    }
  }

  private sendBatch(
    month: string,
    { day, drafts }: ReturnType<typeof batchesByDay>[number],
    { isResent = false, keepalive }: { isResent?: boolean; keepalive: boolean },
  ): void {
    const sent = new Map(drafts.map(([key, draft]) => [key, draft.edit]));
    const values: InputValues = Object.fromEntries(
      drafts.map(([key, draft]) => [key, draft.value]),
    );
    this.update(month, sent, { status: "saving" });
    if (!keepalive) this.sending.add(month);
    void this.deliver(month, patchMadeOn(values, day), sent, {
      keepalive,
      ...(isResent ? { storedAt: () => this.storedAt(month, sent) } : {}),
    });
  }

  /** When the edits `sent` were stored, or undefined if any wasn't. */
  private storedAt(
    month: string,
    sent: Map<InputFieldKey, number>,
  ): Date | undefined {
    let last: Date | undefined;
    for (const [key, edit] of sent) {
      const draft = this.snapshot.drafts[month]?.[key];
      if (draft?.edit !== edit || draft.status !== "stored") return undefined;
      if (last === undefined || draft.storedAt > last) last = draft.storedAt;
    }
    return last;
  }

  private async deliver(
    month: string,
    patch: ReconciliationPatch,
    sent: Map<InputFieldKey, number>,
    options: Parameters<SendPatch>[2],
  ): Promise<void> {
    try {
      const storedAt = await this.send(month, patch, options);
      this.update(month, sent, { status: "stored", storedAt });
    } catch (error) {
      if (error instanceof MonthClosedError) {
        // A closed month can't take edits, so they are dropped, not failed,
        // and the month is marked refused so the page shows it read-only.
        this.clearTimer(month);
        this.snapshot = {
          ...this.snapshot,
          refusedMonths: new Set([...this.snapshot.refusedMonths, month]),
        };
        this.setDrafts(month, {});
      } else {
        this.update(month, sent, { status: "failed" });
      }
    }
    if (options.keepalive) return;
    this.sending.delete(month);
    // Send what was edited meanwhile, unless typing is still going on.
    if (!this.timers.has(month)) this.sendWaiting(month, false);
  }

  // Moves each sent field to `state`, unless it has been edited again since.
  private update(
    month: string,
    sent: Map<InputFieldKey, number>,
    state: DraftState,
  ): void {
    const drafts = this.snapshot.drafts[month] ?? {};
    this.setDrafts(
      month,
      mapDrafts(drafts, (draft, key) =>
        sent.get(key) === draft.edit ? { ...draft, ...state } : draft,
      ),
    );
  }

  private setDrafts(month: string, drafts: Record<InputFieldKey, Draft>) {
    this.snapshot = {
      ...this.snapshot,
      drafts: { ...this.snapshot.drafts, [month]: drafts },
    };
    this.emit();
  }

  // Drops the marks of `marked`, unless the field has been saved again since.
  private clearMarks(month: string, marked: Map<InputFieldKey, number>): void {
    const marks = this.snapshot.justSaved[month] ?? {};
    this.setJustSaved(
      month,
      Object.fromEntries(
        Object.entries(marks).filter(([key, edit]) => marked.get(key) !== edit),
      ),
    );
  }

  private setJustSaved(month: string, marks: Record<InputFieldKey, number>) {
    this.snapshot = {
      ...this.snapshot,
      justSaved: { ...this.snapshot.justSaved, [month]: marks },
    };
    this.emit();
  }

  private clearTimer(month: string): void {
    const timer = this.timers.get(month);
    if (timer !== undefined) clearTimeout(timer);
    this.timers.delete(month);
  }

  private emit(): void {
    for (const listener of this.listeners) listener();
  }
}
