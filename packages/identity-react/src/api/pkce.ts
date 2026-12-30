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
/** localStorage: `{ v: verifier, t: createdAtMs }` for magic links. */
const CROSS_TAB_STORAGE_KEY = 'wg_pkce_verifier_ml';
/** Matches the server's magic-link lifetime; a verifier past it can redeem nothing. */
const CROSS_TAB_TTL_MS = 15 * 60_000;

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
 * has no verifier and cannot redeem the link — that is the point. A live
 * cross-tab verifier is reused, so pressing "send again" leaves the first
 * mail's link working too.
 */
export async function generatePKCEChallenge(opts?: { acrossTabs?: boolean }): Promise<string> {
  ensureBrowser();
  if (opts?.acrossTabs) {
    const live = readCrossTabVerifier();
    if (live) return computeChallengeFromVerifier(live);
  }
  const verifierBytes = new Uint8Array(32);
  window.crypto.getRandomValues(verifierBytes);
  const verifier = base64UrlEncode(verifierBytes);
  if (opts?.acrossTabs) {
    window.localStorage.setItem(CROSS_TAB_STORAGE_KEY, JSON.stringify({ v: verifier, t: Date.now() }));
  } else {
    window.sessionStorage.setItem(VERIFIER_STORAGE_KEY, verifier);
  }
  return computeChallengeFromVerifier(verifier);
}

/** Read the verifier stashed by generatePKCEChallenge(), or null if absent. */
export function readPKCEVerifier(): string | null {
  if (typeof window === 'undefined') return null;
  return readTabVerifier() ?? readCrossTabVerifier();
}

/** The verifier of an OAuth round-trip started in this tab. */
export function readTabVerifier(): string | null {
  if (typeof window === 'undefined') return null;
  return window.sessionStorage.getItem(VERIFIER_STORAGE_KEY);
}

/** The magic-link verifier, if it is still young enough to redeem a link. */
export function readCrossTabVerifier(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CROSS_TAB_STORAGE_KEY);
    const rec = raw ? (JSON.parse(raw) as { v?: unknown; t?: unknown }) : null;
    if (rec && typeof rec.v === 'string' && typeof rec.t === 'number' && Date.now() - rec.t < CROSS_TAB_TTL_MS) {
      return rec.v;
    }
  } catch {
    // unreadable entry: treat as absent
  }
  return null;
}

export function clearTabVerifier(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(VERIFIER_STORAGE_KEY);
}

export function clearCrossTabVerifier(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(CROSS_TAB_STORAGE_KEY);
}

/** Clear the verifier — call after a successful token exchange. */
export function clearPKCEVerifier(): void {
  if (typeof window === 'undefined') return;
  clearTabVerifier();
  clearCrossTabVerifier();
}
