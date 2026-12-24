import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateEmail as firebaseUpdateEmail,
  updatePassword as firebaseUpdatePassword,
  updateProfile as firebaseUpdateProfile,
  type User,
} from "firebase/auth";

import { getClientAuth } from "@/lib/firebase/client";
import {
  exchangeIdTokenForSession,
  noteSignedOut,
} from "@/services/auth-session";

// Exchange the freshly-signed-in user's ID token for the httpOnly session
// cookie the middleware reads. Client Firebase auth alone leaves the server
// unaware the user is signed in, so this must run before any navigation into a
// middleware-gated route. If the exchange fails, the client sign-in is undone
// so the browser is never left signed in to Firebase without a server session.
export async function establishServerSession(user: User): Promise<void> {
  try {
    if (!(await exchangeIdTokenForSession(user))) {
      throw new Error("Failed to establish session");
    }
  } catch (err) {
    try {
      await firebaseSignOut(getClientAuth());
    } catch {
      // Keep the original error: it is the one the caller needs to report.
    }
    throw err;
  }
}

export async function signIn(email: string, password: string) {
  const credential = await signInWithEmailAndPassword(
    getClientAuth(),
    email,
    password,
  );
  await establishServerSession(credential.user);
  return credential;
}

export async function signUp(email: string, password: string) {
  const credential = await createUserWithEmailAndPassword(
    getClientAuth(),
    email,
    password,
  );
  await establishServerSession(credential.user);
  return credential;
}

// Signs in, or creates the account on first use. A popup rather than a
// redirect: the redirect flow loses its result under third-party storage
// partitioning (Safari, Chrome) whenever `authDomain` (*.firebaseapp.com)
// differs from the app's own host.
export async function signInWithGoogle() {
  const credential = await signInWithPopup(
    getClientAuth(),
    new GoogleAuthProvider(),
  );
  await establishServerSession(credential.user);
  return credential;
}

export async function sendPasswordReset(email: string) {
  return sendPasswordResetEmail(getClientAuth(), email);
}

export async function signOut() {
  noteSignedOut();
  return firebaseSignOut(getClientAuth());
}

// Signs the current user in again, for an action that needs a recent sign-in.
// `password` is for an email and password account; without it, Google's popup.
export async function reauthenticate(
  user: User,
  password: string | undefined,
): Promise<void> {
  if (password === undefined) {
    await reauthenticateWithPopup(user, new GoogleAuthProvider());
    return;
  }
  if (!user.email) {
    throw new Error("This account has no email address to sign in with.");
  }
  await reauthenticateWithCredential(
    user,
    EmailAuthProvider.credential(user.email, password),
  );
}

export async function updateDisplayName(user: User, displayName: string) {
  return firebaseUpdateProfile(user, { displayName });
}

export async function updateEmail(user: User, newEmail: string) {
  return firebaseUpdateEmail(user, newEmail);
}

export async function updatePassword(
  user: User,
  currentPassword: string,
  newPassword: string,
) {
  if (!user.email) {
    throw new Error(
      "Password change is unavailable because this account has no email address.",
    );
  }
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  return firebaseUpdatePassword(user, newPassword);
}
