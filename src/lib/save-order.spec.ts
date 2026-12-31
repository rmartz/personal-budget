// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";

import { saveInOrder, setSaveOrderUser } from "@/lib/save-order";

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A save the test finishes, under way for `key`. */
function startSave(key: string) {
  const { promise, reject, resolve } = Promise.withResolvers<string>();
  const result = saveInOrder(key, () => promise);
  return { reject, resolve, result };
}

afterEach(() => {
  window.dispatchEvent(new Event("pageshow"));
  setSaveOrderUser(undefined);
});

describe("saveInOrder", () => {
  it("saves at once with nothing under way", () => {
    const save = vi.fn(() => Promise.resolve());
    void saveInOrder("alone", save);
    expect(save).toHaveBeenCalledOnce();
  });

  it("gives what the save returned", async () => {
    expect(await saveInOrder("result", () => Promise.resolve(7))).toBe(7);
  });

  it("waits for an earlier save of the same thing", async () => {
    const earlier = startSave("same");
    const save = vi.fn(() => Promise.resolve());
    const later = saveInOrder("same", save);
    await settle();
    expect(save).not.toHaveBeenCalled();
    earlier.resolve("stored");
    await later;
    expect(save).toHaveBeenCalledOnce();
  });

  it("doesn't wait for a save of something else", () => {
    const other = startSave("other");
    const save = vi.fn(() => Promise.resolve());
    void saveInOrder("own", save);
    expect(save).toHaveBeenCalledOnce();
    other.resolve("stored");
  });

  it("saves after an earlier save that failed", async () => {
    const earlier = startSave("failed");
    const later = saveInOrder("failed", () => Promise.resolve("stored"));
    earlier.reject(new Error("offline"));
    await expect(earlier.result).rejects.toThrow("offline");
    expect(await later).toBe("stored");
  });

  it("runs three saves one after another", async () => {
    const first = startSave("three");
    const second = Promise.withResolvers<undefined>();
    const third = vi.fn(() => Promise.resolve());
    void saveInOrder("three", () => second.promise);
    const last = saveInOrder("three", third);
    first.resolve("stored");
    await settle();
    expect(third).not.toHaveBeenCalled();
    second.resolve(undefined);
    await last;
    expect(third).toHaveBeenCalledOnce();
  });
});

describe("saveInOrder — the page going away", () => {
  it("sends a waiting save that outlives the page", async () => {
    const earlier = startSave("waiting");
    const save = vi.fn(() => Promise.resolve());
    void saveInOrder("waiting", save, { outlivesPage: true });
    expect(save).not.toHaveBeenCalled();
    window.dispatchEvent(new Event("pagehide"));
    await settle();
    expect(save).toHaveBeenCalledOnce();
    earlier.resolve("stored");
  });

  it("sends one made as the page goes at once", () => {
    const earlier = startSave("last");
    const save = vi.fn(() => Promise.resolve());
    window.dispatchEvent(new Event("pagehide"));
    void saveInOrder("last", save, { outlivesPage: true });
    expect(save).toHaveBeenCalledOnce();
    earlier.resolve("stored");
  });

  it("keeps the order again once the browser comes back to the page", async () => {
    const earlier = startSave("restored");
    window.dispatchEvent(new Event("pagehide"));
    window.dispatchEvent(new Event("pageshow"));
    const save = vi.fn(() => Promise.resolve());
    const later = saveInOrder("restored", save, { outlivesPage: true });
    expect(save).not.toHaveBeenCalled();
    earlier.resolve("stored");
    await later;
  });
});

describe("saveInOrder — a save sent first as the page goes away", () => {
  it("fails an earlier one still waiting, so it can't land last", async () => {
    const first = startSave("overtaken");
    const older = vi.fn(() => Promise.resolve());
    const waiting = saveInOrder("overtaken", older);
    window.dispatchEvent(new Event("pagehide"));
    void saveInOrder("overtaken", () => Promise.resolve(), {
      outlivesPage: true,
    });
    window.dispatchEvent(new Event("pageshow"));
    await expect(waiting).rejects.toThrow("later save");
    first.resolve("stored");
    await settle();
    expect(older).not.toHaveBeenCalled();
  });

  it("still sends one that nothing overtook once the browser comes back", async () => {
    const first = startSave("resumed");
    const save = vi.fn(() => Promise.resolve());
    const waiting = saveInOrder("resumed", save);
    window.dispatchEvent(new Event("pagehide"));
    window.dispatchEvent(new Event("pageshow"));
    first.resolve("stored");
    await waiting;
    expect(save).toHaveBeenCalledOnce();
  });
});

describe("setSaveOrderUser", () => {
  it("never sends a waiting save once the user signs out, even back in", async () => {
    setSaveOrderUser("user-a");
    const earlier = startSave("again");
    const save = vi.fn(() => Promise.resolve());
    const later = saveInOrder("again", save);
    setSaveOrderUser(undefined);
    setSaveOrderUser("user-a");
    earlier.resolve("stored");
    await expect(later).rejects.toThrow("user changed");
    expect(save).not.toHaveBeenCalled();
  });

  it("never sends a waiting save as another user", async () => {
    setSaveOrderUser("user-a");
    const earlier = startSave("users");
    const save = vi.fn(() => Promise.resolve());
    const later = saveInOrder("users", save);
    setSaveOrderUser("user-b");
    earlier.resolve("stored");
    await expect(later).rejects.toThrow("user changed");
    expect(save).not.toHaveBeenCalled();
  });

  it("doesn't hold up a user's saves for the last one's", () => {
    setSaveOrderUser("user-a");
    const earlier = startSave("shared");
    setSaveOrderUser("user-b");
    const save = vi.fn(() => Promise.resolve());
    void saveInOrder("shared", save);
    expect(save).toHaveBeenCalledOnce();
    earlier.resolve("stored");
  });
});
