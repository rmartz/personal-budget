/**
 * Keeps saves of the same thing in the order they were made, whichever page
 * or visit makes them. The last write to reach the database wins, so a save
 * made while an earlier one is still under way waits for it: otherwise a slow
 * request from a page the user has left could replace a newer value entered
 * on coming back (#1337).
 *
 * The order lasts as long as the tab's page load. As the page is closed or
 * reloaded nothing can wait, so a save that `outlivesPage` is sent at once and
 * may land before an earlier one, or after one made once the page has loaded
 * again. An earlier request that loses its connection may also still be
 * handled by the server after a later one.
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
 * sent, since the server would take it as the new user's.
 */
export function setSaveOrderUser(uid: string | undefined): void {
  signedInUid = uid;
}

/**
 * Runs `save` once every earlier save with the same `key` has finished, stored
 * or not, and at once if there is none.
 */
export async function saveInOrder<T>(
  key: string,
  save: () => Promise<T>,
  { outlivesPage = false }: { outlivesPage?: boolean } = {},
): Promise<T> {
  const saves = unfinished.get(key) ?? new Set<Promise<void>>();
  const earlier = [...saves];
  const finished = Promise.withResolvers<undefined>();
  saves.add(finished.promise);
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
    finished.resolve(undefined);
    saves.delete(finished.promise);
    if (saves.size === 0) unfinished.delete(key);
  }
}

async function finishedOrPageHides(saves: Promise<void>[]): Promise<void> {
  const hiding = Promise.withResolvers<undefined>();
  const send = () => {
    hiding.resolve(undefined);
  };
  sendNow.add(send);
  await Promise.race([Promise.all(saves), hiding.promise]);
  sendNow.delete(send);
}
