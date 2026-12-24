"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { toast } from "sonner";

import { ProfileSettingsView } from "@/components/profile";
import { DELETE_ACCOUNT_DIALOG_COPY } from "@/components/profile/DeleteAccountDialog";
import { hasPasswordProvider } from "@/components/profile/has-password-provider";
import { useAuth } from "@/hooks/use-auth";
import type {
  AccountDeletionResult,
  ReauthMethod,
} from "@/lib/account-deletion";
import { requestAccountDeletion } from "@/services/account-deletion";
import { fetchApi } from "@/services/api-fetch";
import { reauthenticate, signOut } from "@/services/auth";
import { downloadDataExport } from "@/services/data-export";
import { restoreDataExport } from "@/services/data-restore";

function deriveInitials(displayName: string, email: string): string {
  if (displayName.trim() !== "") {
    const words = displayName.trim().split(/\s+/);
    return words
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("");
  }
  return email[0]?.toUpperCase() ?? "";
}

function reauthMethodFor(
  providerData: readonly { providerId: string }[],
): ReauthMethod {
  if (hasPasswordProvider(providerData)) return "password";
  if (providerData.some(({ providerId }) => providerId === "google.com")) {
    return "google";
  }
  return "sign-in-again";
}

export default function ProfilePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  // The ID token a deletion was first sent with. A failed deletion disables
  // the account, after which no fresh token can be issued, so a retry reuses
  // this one.
  const deletionToken = useRef<string | undefined>(undefined);

  if (loading || !user) {
    return null;
  }

  const displayName = user.displayName ?? "";
  const email = user.email ?? "";
  const initials = deriveInitials(displayName, email);

  async function handleRestoreData(fileText: string) {
    await restoreDataExport(fileText);
    // Live subscriptions follow the restored data on their own; figures
    // loaded through the API are refetched.
    await queryClient.invalidateQueries();
  }

  async function handleDeleteAccount(): Promise<AccountDeletionResult> {
    if (!user) return "failed";
    let token: string;
    try {
      token = deletionToken.current ?? (await user.getIdToken());
    } catch {
      return "failed";
    }
    deletionToken.current = token;
    const result = await requestAccountDeletion(token);
    if (result === "deleted") {
      // The server deleted the session cookie and the Auth user.
      await signOut();
      toast.success(DELETE_ACCOUNT_DIALOG_COPY.deleted);
      router.replace("/sign-in");
    }
    return result;
  }

  async function handleReauthenticate(password: string | undefined) {
    if (!user) return;
    await reauthenticate(user, password);
    deletionToken.current = await user.getIdToken(true);
  }

  async function handleSignOut() {
    try {
      await fetchApi("/api/auth/session", { method: "DELETE" });
    } finally {
      await signOut();
      router.push("/sign-in");
    }
  }

  return (
    <ProfileSettingsView
      displayName={displayName}
      email={email}
      initials={initials}
      reauthMethod={reauthMethodFor(user.providerData)}
      onDeleteAccount={handleDeleteAccount}
      onReauthenticate={handleReauthenticate}
      onExportData={downloadDataExport}
      onRestoreData={handleRestoreData}
      onSignOut={() => void handleSignOut()}
    />
  );
}
