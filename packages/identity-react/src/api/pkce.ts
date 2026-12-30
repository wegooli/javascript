import { IdentityError, IdentityErrorCodes } from './errors';
/**
 * RFC 7636 PKCE helpers — used when initiating an OAuth flow against the BFF.
 *
 * Browser-only: relies on the Web Crypto API (`crypto.subtle.digest`,
 * `crypto.getRandomValues`). All modern browsers ship these in secure
 * contexts (HTTPS or localhost). On server-side render the functions throw —
 * callers must guard with `typeof window !== 'undefined'`.
 */

const VERIFIER_STORAGE_KEY = 'wg_pkce_verifier';

/** Encode a Uint8Array as base64url (RFC 4648 §5, no padding). */
function base64UrlEncode(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function ensureBrowser(): void {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    throw new IdentityError('PKCE requires the Web Crypto API (browser secure context).', {
      code: IdentityErrorCodes.cryptoUnavailable,
    });
  }
}

/**
 * Compute the S256 PKCE challenge from a verifier string.
 *
 * Per RFC 7636 §4.2:
 *     code_challenge = BASE64URL(SHA256(ASCII(code_verifier)))
 *
 * The hash input is the **ASCII bytes of the base64url-encoded verifier
 * string**, not the random bytes that produced it. Servers that follow the
 * spec (e.g. the BFF's `sha256.Sum256([]byte(req.CodeVerifier))`) reject a
 * hash of the raw bytes with `code_verifier mismatch`.
 *
 * Exported so unit tests can pin the implementation against the RFC 7636 §B
 * appendix test vector — drift on the hash input was exactly the SDK 1.0.3
 * regression. Library consumers should keep using `generatePKCEChallenge()`.
 */
export async function computeChallengeFromVerifier(verifier: string): Promise<string> {
  ensureBrowser();
  const verifierAscii = new TextEncoder().encode(verifier);
  const digest = await window.crypto.subtle.digest('SHA-256', verifierAscii);
  return base64UrlEncode(new Uint8Array(digest));
}

/**
 * Generate a fresh PKCE verifier and stash it under VERIFIER_STORAGE_KEY.
 * Returns the matching S256 challenge — the caller sends it as
 * `code_challenge=…`.
 *
 * The verifier never leaves the browser. By default it lives in
 * sessionStorage (per tab), which fits the OAuth round-trip in the same tab.
 * `acrossTabs` puts it in localStorage instead, for a magic link: the mail
 * client opens it in a new tab of the same browser. Another browser or device
 * has no verifier and cannot redeem the link — that is the point.
 */
export async function generatePKCEChallenge(opts?: { acrossTabs?: boolean }): Promise<string> {
  ensureBrowser();
  const verifierBytes = new Uint8Array(32);
  window.crypto.getRandomValues(verifierBytes);
  const verifier = base64UrlEncode(verifierBytes);
  (opts?.acrossTabs ? window.localStorage : window.sessionStorage).setItem(VERIFIER_STORAGE_KEY, verifier);
  return computeChallengeFromVerifier(verifier);
}

/** Read the verifier stashed by generatePKCEChallenge(), or null if absent. */
export function readPKCEVerifier(): string | null {
  if (typeof window === 'undefined') return null;
  return (
    window.sessionStorage.getItem(VERIFIER_STORAGE_KEY) ??
    window.localStorage.getItem(VERIFIER_STORAGE_KEY)
  );
}

/** Clear the verifier — call after a successful token exchange. */
export function clearPKCEVerifier(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(VERIFIER_STORAGE_KEY);
  window.localStorage.removeItem(VERIFIER_STORAGE_KEY);
}
