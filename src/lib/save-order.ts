/**
 * Keeps saves of the same thing in the order they were made, whichever page
 * or visit makes them. The last write to reach the database wins, so a save
 * made while an earlier one is still under way waits for it: otherwise a slow
 * request from a page the user has left could replace a newer value entered
 * on coming back (#1337).
 *
 * The order lasts as long as the tab's page load. As the page is closed or
 * reloaded nothing can wait: every waiting save that `outlivesPage` is sent at
 * once, so they may land in any order, or after a save made once the page has
 * loaded again. Any other waiting save is lost, so its page asks before
 * closing (`useWarnBeforeLeaving`). An earlier request that loses its
 * connection or times out may also still be handled after a later one.
 *
 * TanStack Query's mutation `scope` orders saves too, but can't send the
 * waiting ones as the page closes.
 */

// The saves not finished yet, by what they save.
const unfinished = new Map<string, Set<Promise<void>>>();
// Sends the waiting saves that outlive the page, as it goes away.
const sendNow = new Set<() => void>();
let isPageHiding = false;
let signedInUid: string | undefined;

if (typeof window !== "undefined") {
  // Capture, so it runs before a page's own listener makes its last saves.
  window.addEventListener(
    "pagehide",
    () => {
      isPageHiding = true;
      for (const send of sendNow) send();
    },
    { capture: true },
  );
  // The browser kept the page, and has come back to it.
  window.addEventListener("pageshow", () => {
    isPageHiding = false;
  });
}

/**
 * Notes who is signed in. A save still waiting when that changes is never
 * sent, since the server would take it as the new user's, and the new user's
 * saves don't wait for the last one's.
 */
export function setSaveOrderUser(uid: string | undefined): void {
  if (uid !== signedInUid) unfinished.clear();
  signedInUid = uid;
}

/** The `saveInOrder` key for edits of one transaction, a Bill's payment too. */
export function transactionSaveKey(
  uid: string,
  ledgerId: string,
  id: string,
): string {
  return `transaction/${uid}/${ledgerId}/${id}`;
}

/**
 * Runs `save` once every earlier save with the same `key` has finished, stored
 * or not, and at once if there is none. `outlivesPage` is for a request sent
 * with `keepalive`, which doesn't wait as the page closes. Never nest two saves
 * with one key: the inner would wait for the outer forever.
 */
export async function saveInOrder<T>(
  key: string,
  save: () => Promise<T>,
  { outlivesPage = false }: { outlivesPage?: boolean } = {},
): Promise<T> {
  const saves = unfinished.get(key) ?? new Set<Promise<void>>();
  const earlier = [...saves];
  let finish: () => void = () => undefined;
  const finished = new Promise<void>((resolve) => {
    finish = resolve;
  });
  saves.add(finished);
  unfinished.set(key, saves);
  try {
    if (earlier.length > 0 && !(outlivesPage && isPageHiding)) {
      const uid = signedInUid;
      await (outlivesPage
        ? finishedOrPageHides(earlier)
        : Promise.all(earlier));
      if (uid !== signedInUid) {
        throw new Error("The user changed before a waiting save was sent");
      }
    }
    return await save();
  } finally {
    finish();
    saves.delete(finished);
    if (saves.size === 0 && unfinished.get(key) === saves) {
      unfinished.delete(key);
    }
  }
}

async function finishedOrPageHides(saves: Promise<void>[]): Promise<void> {
  await new Promise<void>((resolve) => {
    const send = () => {
      sendNow.delete(send);
      resolve();
    };
    sendNow.add(send);
    void Promise.all(saves).finally(send);
  });
}
