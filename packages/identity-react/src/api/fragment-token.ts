/**
 * Drop a session handed back in the URL fragment (`#access_token=…`) without
 * using it, and scrub it from the address bar.
 *
 * The SDK used to store whatever token it found there. Nothing ties such a
 * token to the browser that started the sign-in, so a link someone else made
 * — `https://app.example.com/#access_token=<their session>` — signed the
 * person who clicked it into the maker's account, where anything they typed
 * landed. Redirect sign-ins (social, magic links) now come back as a one-time
 * `?code=` that only this browser's PKCE verifier can redeem
 * (see handleOAuthCallback), so a fragment token is never ours to trust.
 *
 * The URL is only rewritten when a token was actually present — a hash-router
 * path like `#/settings` must survive untouched.
 */
export function discardAccessTokenFragment(): boolean {
  if (typeof window === 'undefined') return false;

  const raw = window.location.hash.replace(/^#/, '');
  if (!raw) return false;

  const params = new URLSearchParams(raw);
  if (!params.has('access_token')) return false;

  // Leave any other fragment content alone; drop the '#' when nothing is left.
  params.delete('access_token');
  const rest = params.toString();
  const { pathname, search } = window.location;
  window.history.replaceState({}, '', `${pathname}${search}${rest ? `#${rest}` : ''}`);

  return true;
}
