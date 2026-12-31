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
 * loaded again. Any other waiting save is lost, and only a Bill amount entered
 * on this visit to Reconcile makes the browser ask first
 * (`useWarnBeforeLeaving`). An earlier request that loses its connection or
 * times out may also still be handled after a later one.
 *
 * TanStack Query's mutation `scope` orders saves too, but can't send the
 * waiting ones as the page closes.
 */

interface Save {
  finished: Promise<void>;
  /** Fails the save if it is still waiting: a later one has gone first. */
  overtake: () => void;
}

// The saves not finished yet, by what they save.
const unfinished = new Map<string, Set<Save>>();
// Sends the waiting saves that outlive the page, as it goes away.
const sendNow = new Set<() => void>();
let isPageHiding = false;
let signedInUid: string | undefined;
// Goes up with each change of user, so signing out and in again counts too.
let session = 0;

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
  if (uid === signedInUid) return;
  signedInUid = uid;
  session += 1;
  unfinished.clear();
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
 * with `keepalive`, which doesn't wait as the page closes. Any earlier save it
 * overtakes then fails instead of being sent after it if the browser comes back
 * to the page. Never nest two saves with one key: the inner would wait for the
 * outer forever.
 */
export async function saveInOrder<T>(
  key: string,
  save: () => Promise<T>,
  { outlivesPage = false }: { outlivesPage?: boolean } = {},
): Promise<T> {
  const saves = unfinished.get(key) ?? new Set<Save>();
  const earlier = [...saves];
  let finish: () => void = () => undefined;
  const finished = new Promise<void>((resolve) => {
    finish = resolve;
  });
  let overtake: () => void = () => undefined;
  const overtaken = new Promise<never>((_resolve, reject) => {
    overtake = () => {
      reject(new Error("A later save was sent first"));
    };
  });
  // Only a save still waiting heeds it.
  overtaken.catch(() => undefined);
  const own: Save = { finished, overtake };
  saves.add(own);
  unfinished.set(key, saves);
  try {
    if (earlier.length > 0 && !(outlivesPage && isPageHiding)) {
      const startedIn = session;
      const allFinished = Promise.all(
        earlier.map(({ finished: done }) => done),
      );
      await (outlivesPage
        ? finishedOrPageHides(allFinished)
        : Promise.race([allFinished, overtaken]));
      if (startedIn !== session) {
        throw new Error("The user changed before a waiting save was sent");
      }
    }
    if (outlivesPage) for (const { overtake: fail } of earlier) fail();
    return await save();
  } finally {
    finish();
    saves.delete(own);
    if (saves.size === 0 && unfinished.get(key) === saves) {
      unfinished.delete(key);
    }
  }
}

async function finishedOrPageHides(
  allFinished: Promise<unknown>,
): Promise<void> {
  await new Promise<void>((resolve) => {
    const send = () => {
      sendNow.delete(send);
      resolve();
    };
    sendNow.add(send);
    void allFinished.finally(send);
  });
}
