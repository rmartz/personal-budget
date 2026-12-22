import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

import { makeSentryBuildOptions } from "./src/lib/sentry-build-options";

const nextConfig: NextConfig = {
  // Stop `next dev` from writing its managed blocks into the hand-authored
  // AGENTS.md (#825). scripts/check-next-agent-blocks.mjs backs this up in
  // pre-commit and CI, in case a later Next.js version adds another block.
  agentRules: false,
  experimental: { agentUpgrade: false },
  reactCompiler: true,
  // Bundle firebase-admin instead of loading it as a runtime external (Next
  // externalises it by default). As an external, its jwks-rsa dependency
  // require()s the ESM-only jose at runtime, which fails with ERR_REQUIRE_ESM
  // in the Vercel function runtime and 500s every route that touches
  // firebase-admin/auth (#515).
  transpilePackages: ["firebase-admin"],
  // Serve Firebase's auth handler from the app's own host, so Google sign-in
  // runs on the same site as the app (`authDomainForHost`, #1162). The handler
  // also reads `/__/firebase/init.json` from the host it runs on.
  rewrites() {
    const firebaseAuthHost = process.env["NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN"];
    return Promise.resolve(
      firebaseAuthHost === undefined
        ? []
        : [
            {
              destination: `https://${firebaseAuthHost}/__/auth/:path*`,
              source: "/__/auth/:path*",
            },
            {
              destination: `https://${firebaseAuthHost}/__/firebase/:path*`,
              source: "/__/firebase/:path*",
            },
          ],
    );
  },
};

// Files named `page.dev.tsx` or `route.dev.ts` are routes only under `next dev`.
// `next build` never sees them as routes, so nothing they import is bundled.
const DEV_ONLY_PAGE_EXTENSIONS = ["dev.tsx", "dev.ts"];
const PAGE_EXTENSIONS = ["tsx", "ts", "jsx", "js"];

// Always a new object, because withSentryConfig changes the one it is given.
export function configForPhase(phase: string): NextConfig {
  return phase === PHASE_DEVELOPMENT_SERVER
    ? {
        ...nextConfig,
        pageExtensions: [...DEV_ONLY_PAGE_EXTENSIONS, ...PAGE_EXTENSIONS],
      }
    : { ...nextConfig };
}

export default withSentryConfig(configForPhase, makeSentryBuildOptions());
