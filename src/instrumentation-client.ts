import * as Sentry from "@sentry/nextjs";

import { initSentry } from "@/lib/sentry-init";

// Initialises Sentry in the browser. Next.js finds this file by its name and
// location, and Turbopack builds load no other browser entry point for Sentry:
// the older `sentry.client.config.ts` is silently ignored (#514).
initSentry(process.env["NEXT_PUBLIC_SENTRY_DSN"]);

// Tells Sentry about client-side navigations, so an error is reported under the
// route it happened on instead of the first page loaded.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
