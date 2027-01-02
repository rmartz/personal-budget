import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { verifySessionCookie } from "@/lib/auth/verify-session-cookie";
import {
  AUTHENTICATED_HOME_PATH,
  SESSION_COOKIE_NAME,
} from "@/lib/auth-constants";
import { PRIVACY_PATH, TERMS_PATH } from "@/lib/legal-paths";
import {
  TEST_USER_PATH,
  testUserNameFromHost,
} from "@/lib/test-user/test-user-host";

function isAuthRoute(pathname: string): boolean {
  return (
    pathname.startsWith("/sign-in") ||
    pathname.startsWith("/sign-up") ||
    pathname.startsWith("/forgot-password")
  );
}

// The app's icons (src/app/favicon.ico, icon.svg, apple-icon.png) must load
// signed out too, or the sign-in page's tab shows no icon. Keep in step with
// `config.matcher`, which Next.js needs as a literal.
export const APP_ICON_PATHS = ["/apple-icon.png", "/favicon.ico", "/icon.svg"];

function isExcludedPath(pathname: string): boolean {
  return (
    pathname.startsWith("/_next/") ||
    APP_ICON_PATHS.includes(pathname) ||
    // Firebase's auth handler, proxied to *.firebaseapp.com (next.config.ts).
    pathname.startsWith("/__/") ||
    pathname === "/api" ||
    pathname.startsWith("/api/")
  );
}

// Under `next dev`, a signed-out `<name>.localhost` goes to its test user's page
// instead of the landing page or sign-in form. `/sign-in` itself stays
// reachable. A production build drops the branch.
function isTestUserHost(request: NextRequest): boolean {
  return (
    process.env.NODE_ENV === "development" &&
    testUserNameFromHost(request.headers.get("host")) !== undefined
  );
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isExcludedPath(pathname)) {
    return NextResponse.next();
  }

  if (process.env.NODE_ENV === "development" && pathname === TEST_USER_PATH) {
    return NextResponse.next();
  }

  // The same page signed in or out, so there is no session to check.
  if (pathname === PRIVACY_PATH || pathname === TERMS_PATH) {
    return NextResponse.next();
  }

  const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const isAuthenticated = await verifySessionCookie(
    sessionCookie,
    process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"],
  );

  if (isAuthRoute(pathname)) {
    if (isAuthenticated) {
      return NextResponse.redirect(
        new URL(AUTHENTICATED_HOME_PATH, request.url),
      );
    }
    return NextResponse.next();
  }

  if (pathname === "/") {
    if (isAuthenticated) {
      return NextResponse.redirect(
        new URL(AUTHENTICATED_HOME_PATH, request.url),
      );
    }
    if (!isTestUserHost(request)) {
      return NextResponse.next();
    }
  }

  if (!isAuthenticated) {
    const signInUrl = new URL(
      isTestUserHost(request) ? TEST_USER_PATH : "/sign-in",
      request.url,
    );
    signInUrl.searchParams.set(
      "next",
      request.nextUrl.pathname + request.nextUrl.search,
    );
    return NextResponse.redirect(signInUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|__/|api(?:/|$)).*)",
  ],
};
