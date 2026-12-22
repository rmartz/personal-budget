import { type FirebaseApp, getApps, initializeApp } from "firebase/app";
import { type Auth, getAuth } from "firebase/auth";

import { authDomainForHost } from "@/lib/firebase/auth-domain";

const firebaseConfig = {
  apiKey: process.env["NEXT_PUBLIC_FIREBASE_API_KEY"],
  authDomain: authDomainForHost(
    typeof window === "undefined" ? undefined : window.location.host,
    process.env["NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN"],
  ),
  projectId: process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"],
  // Only needed for Realtime Database — remove if using Firestore only
  databaseURL: process.env["NEXT_PUBLIC_FIREBASE_DATABASE_URL"],
};

export function getClientApp(): FirebaseApp {
  return (
    getApps().find((a) => a.name === "[DEFAULT]") ??
    initializeApp(firebaseConfig)
  );
}

let clientAuth: Auth | undefined;

export function getClientAuth(): Auth {
  clientAuth ??= getAuth(getClientApp());
  return clientAuth;
}
