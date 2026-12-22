// The app's hosted domain. Production, staging and every PR preview are served
// on it or a subdomain, and each proxies Firebase's auth handler at
// `/__/auth/*` (see `rewrites` in next.config.ts).
const APP_DOMAIN = "budget.reedmartz.com";

// Where Firebase's auth handler is reached from, given as the client's
// `authDomain`. On the app's own hosts it is the page's host, so the handler
// runs on the same site as the app: on *.firebaseapp.com, iOS Safari
// partitions the handler's storage, and Google sign-in ends on Firebase's
// "missing initial state" page (#1162). Elsewhere (local dev) it stays the
// configured *.firebaseapp.com domain.
export function authDomainForHost(
  host: string | undefined,
  configuredAuthDomain: string | undefined,
): string | undefined {
  if (host === undefined) return configuredAuthDomain;
  const hostname = host.split(":")[0] ?? "";
  return hostname === APP_DOMAIN || hostname.endsWith(`.${APP_DOMAIN}`)
    ? host
    : configuredAuthDomain;
}
