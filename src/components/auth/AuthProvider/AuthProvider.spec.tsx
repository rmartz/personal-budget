import { act, cleanup, render, screen } from "@testing-library/react";
import { useContext } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AuthContext, AuthProvider } from "@/components/auth/AuthProvider";

const {
  listeners,
  renewServerSessionIfDue,
  restoreClientSession,
  setSaveOrderUser,
  setUnreadableRecordsUser,
} = vi.hoisted(() => ({
  listeners: [] as ((user: { uid: string } | null) => void)[],
  renewServerSessionIfDue: vi.fn(),
  restoreClientSession: vi.fn(),
  setSaveOrderUser: vi.fn(),
  setUnreadableRecordsUser: vi.fn(),
}));

vi.mock("firebase/auth", () => ({
  onAuthStateChanged: (
    _auth: unknown,
    listener: (user: { uid: string } | null) => void,
  ) => {
    listeners.push(listener);
    return () => undefined;
  },
}));
vi.mock("@/lib/firebase/client", () => ({ getClientAuth: () => ({}) }));
vi.mock("@/lib/firebase/unreadable-records", () => ({
  setUnreadableRecordsUser,
}));
vi.mock("@/lib/save-order", () => ({ setSaveOrderUser }));
vi.mock("@/services/auth-session", () => ({
  renewServerSessionIfDue,
  restoreClientSession,
}));

beforeEach(() => {
  restoreClientSession.mockResolvedValue(false);
  renewServerSessionIfDue.mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  listeners.length = 0;
  vi.clearAllMocks();
});

async function report(user: { uid: string } | null): Promise<void> {
  await act(async () => {
    for (const listener of listeners) listener(user);
    await Promise.resolve();
  });
}

function AuthState() {
  const { loading, user } = useContext(AuthContext);
  return (
    <span data-testid="state">
      {loading ? "loading" : (user?.uid ?? "signed-out")}
    </span>
  );
}

function renderProvider() {
  render(
    <AuthProvider>
      <AuthState />
    </AuthProvider>,
  );
}

function shownState(): string | null {
  return screen.getByTestId("state").textContent;
}

describe("AuthProvider", () => {
  it("tells the unreadable-records store who signed in", async () => {
    renderProvider();
    await report({ uid: "uid-7" });
    expect(setUnreadableRecordsUser).toHaveBeenCalledWith("uid-7");
  });

  it("tells the save order who signed in, so none is sent as another", async () => {
    renderProvider();
    await report({ uid: "uid-7" });
    expect(setSaveOrderUser).toHaveBeenLastCalledWith("uid-7");
  });

  it("tells the store when there is no user", async () => {
    renderProvider();
    await report(null);
    expect(setUnreadableRecordsUser).toHaveBeenCalledWith(undefined);
  });

  it("renews the server session for a kept sign-in", async () => {
    renderProvider();
    await report({ uid: "uid-7" });
    expect(renewServerSessionIfDue).toHaveBeenCalledWith({ uid: "uid-7" });
  });

  it("tries to restore the sign-in when the browser kept none", async () => {
    renderProvider();
    await report(null);
    expect(restoreClientSession).toHaveBeenCalledOnce();
  });

  it("shows signed out when there is nothing to restore", async () => {
    renderProvider();
    await report(null);
    expect(shownState()).toBe("signed-out");
  });

  it("stays loading while a restore signs the user back in", async () => {
    restoreClientSession.mockResolvedValue(true);
    renderProvider();
    await report(null);
    expect(shownState()).toBe("loading");
  });

  it("shows the restored user", async () => {
    restoreClientSession.mockResolvedValue(true);
    renderProvider();
    await report(null);
    await report({ uid: "uid-8" });
    expect(shownState()).toBe("uid-8");
  });

  it("does not restore after a later sign-out", async () => {
    renderProvider();
    await report({ uid: "uid-7" });
    await report(null);
    expect(restoreClientSession).not.toHaveBeenCalled();
  });

  it("keeps a sign-in made while a failed restore was pending", async () => {
    let finishRestore: (restored: boolean) => void = () => undefined;
    restoreClientSession.mockReturnValue(
      new Promise<boolean>((resolve) => {
        finishRestore = resolve;
      }),
    );
    renderProvider();
    await report(null);
    await report({ uid: "uid-9" });
    await act(async () => {
      finishRestore(false);
      await Promise.resolve();
    });
    expect(shownState()).toBe("uid-9");
  });
});
