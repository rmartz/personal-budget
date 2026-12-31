"use client";

import { onAuthStateChanged, type User } from "firebase/auth";
import { createContext, useEffect, useState } from "react";

import { getClientAuth } from "@/lib/firebase/client";
import { setUnreadableRecordsUser } from "@/lib/firebase/unreadable-records";
import { setSaveOrderUser } from "@/lib/save-order";
import {
  renewServerSessionIfDue,
  restoreClientSession,
} from "@/services/auth-session";

export interface AuthContextValue {
  user: User | null;
  loading: boolean;
}

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
});

export interface AuthProviderViewProps {
  user: User | null;
  loading: boolean;
  children: React.ReactNode;
}

export function AuthProviderView({
  user,
  loading,
  children,
}: AuthProviderViewProps) {
  return (
    <AuthContext.Provider value={{ user, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export interface AuthProviderProps {
  children: React.ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Only the first report is the sign-in the browser kept from last time.
    // Restoring on a later `null` would undo a deliberate sign-out.
    let isFirstReport = true;
    let hasLaterReport = false;

    function publish(nextUser: User | null): void {
      setUnreadableRecordsUser(nextUser?.uid);
      setSaveOrderUser(nextUser?.uid);
      setUser(nextUser);
      setLoading(false);
    }

    async function handleFirstReport(nextUser: User | null): Promise<void> {
      if (nextUser !== null) {
        void renewServerSessionIfDue(nextUser);
        publish(nextUser);
        return;
      }
      // The browser lost its stored sign-in (iOS Safari does). If the server
      // session is still valid, signing back in fires this listener again with
      // the user, so stay loading until then (#1162).
      // A sign-in made meanwhile (on the sign-in page) has the last word.
      const restored = await restoreClientSession();
      if (!restored && !hasLaterReport) publish(null);
    }

    return onAuthStateChanged(getClientAuth(), (nextUser) => {
      if (isFirstReport) {
        isFirstReport = false;
        void handleFirstReport(nextUser);
        return;
      }
      hasLaterReport = true;
      publish(nextUser);
    });
  }, []);

  return (
    <AuthProviderView user={user} loading={loading}>
      {children}
    </AuthProviderView>
  );
}
