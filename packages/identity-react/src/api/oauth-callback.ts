import type { TokenExchangeRequest, TokenExchangeResponse } from '@wegooli/identity-types';
import { bffClient, writeAccessToken } from './bff-client';
import { clearCrossTabVerifier, clearTabVerifier, readCrossTabVerifier, readTabVerifier } from './pkce';
import { promotePendingMethod } from './last-method';

/**
 * Inspect `window.location.search` for a `?code=…` parameter left by the
 * BFF's OAuth callback. When found, exchange it against POST /api/auth/token
 * (using the verifier stashed at OAuth start), persist the returned bearer
 * token, and scrub `code` from the URL so a reload/refresh doesn't try again.
 *
 * Returns `true` when a callback was processed (the IdentityProvider can use
 * this signal to refresh `/api/auth/me` immediately rather than waiting for
 * the mount-time fetch). Returns `false` for normal page loads.
 *
 * Failure modes are swallowed silently — the caller's existing /api/auth/me
 * polling will report the user as anonymous and the SignIn component will
 * surface the issue on the next attempt. We never want a stray sessionStorage
 * verifier to throw past the consumer's app boundary.
 */
const ELSEWHERE_KEY = 'wg_link_opened_elsewhere';
/** Fired on window when the note is left, for a SignIn already on screen. */
export const LINK_OPENED_ELSEWHERE_EVENT = 'wg:link-opened-elsewhere';

function markLinkOpenedElsewhere(): void {
  window.sessionStorage.setItem(ELSEWHERE_KEY, '1');
  window.dispatchEvent(new Event(LINK_OPENED_ELSEWHERE_EVENT));
}

/**
 * Whether a sign-in link just landed in a browser that holds no verifier for
 * it, clearing the note. SignIn shows a hint to type the mailed code instead.
 */
export function takeLinkOpenedElsewhere(): boolean {
  if (typeof window === 'undefined') return false;
  const was = window.sessionStorage.getItem(ELSEWHERE_KEY) === '1';
  window.sessionStorage.removeItem(ELSEWHERE_KEY);
  return was;
}

export async function handleOAuthCallback(): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  if (!code) return false;

  // A round-trip started in this tab wins; otherwise this is a magic link
  // opened from the mail client.
  const tabVerifier = readTabVerifier();
  const verifier = tabVerifier ?? readCrossTabVerifier();

  // Strip `?code=` regardless of what happens next so a reload doesn't loop.
  // history.replaceState keeps the rest of the user's path/hash intact.
  url.searchParams.delete('code');
  // Some IdPs also reflect a `state` param past the BFF (defensive cleanup).
  url.searchParams.delete('state');
  const cleaned = url.pathname + (url.search ? url.search : '') + url.hash;
  window.history.replaceState({}, '', cleaned);

  if (!verifier) {
    // No verifier means the SDK can't prove ownership of this code — most
    // often a magic link read on another device. Leave a note for SignIn.
    markLinkOpenedElsewhere();
    return false;
  }

  try {
    const body: TokenExchangeRequest = { code, code_verifier: verifier };
    const resp = await bffClient.post<TokenExchangeResponse>('/api/auth/token', body);
    if (resp?.access_token) {
      writeAccessToken(resp.access_token);
    }
    // The redirect completed, so the method stashed before leaving the page is
    // now a *completed* sign-in and can be shown as "last used" next time.
    promotePendingMethod();
    if (!tabVerifier) clearCrossTabVerifier();
    return true;
  } catch {
    // bffClient throws on non-2xx; nothing actionable here. The user appears
    // unauthenticated to /api/auth/me; SignIn renders again.
    return false;
  } finally {
    // The tab's verifier is single-use. The magic-link one survives a failed
    // exchange, so a planted or stale `?code=` cannot cancel a pending link.
    clearTabVerifier();
  }
}
