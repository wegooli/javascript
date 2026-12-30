// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { handleOAuthCallback } from './oauth-callback';
import { configureBffClient } from './bff-client';
import { generatePKCEChallenge, readCrossTabVerifier, readTabVerifier } from './pkce';

let sent: { code: string; code_verifier: string }[] = [];
let status = 200;

beforeEach(() => {
  sent = [];
  status = 200;
  window.localStorage.clear();
  window.sessionStorage.clear();
  configureBffClient('https://bff.example.com', 'pk_test', '/sign-in');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init: RequestInit) => {
      sent.push(JSON.parse(init.body as string));
      const body = status === 200 ? { access_token: 'sess', token_type: 'Bearer', expires_in: 60 } : { error: 'invalid_grant' };
      return new Response(JSON.stringify(body), { status });
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

const land = (code: string) => window.history.replaceState({}, '', `/home?code=${code}`);

describe('handleOAuthCallback', () => {
  it('a failed exchange does not cancel a pending magic link', async () => {
    await generatePKCEChallenge({ acrossTabs: true });
    status = 400; // e.g. a planted ?code=
    land('planted');

    expect(await handleOAuthCallback()).toBe(false);
    expect(readCrossTabVerifier()).not.toBeNull();
    expect(window.location.search).toBe('');
  });

  it('a redeemed magic link spends its verifier', async () => {
    await generatePKCEChallenge({ acrossTabs: true });
    const v = readCrossTabVerifier();
    land('real');

    expect(await handleOAuthCallback()).toBe(true);
    expect(sent[0]).toEqual({ code: 'real', code_verifier: v });
    expect(readCrossTabVerifier()).toBeNull();
  });

  it("this tab's round-trip wins and leaves the magic link pending", async () => {
    await generatePKCEChallenge({ acrossTabs: true });
    await generatePKCEChallenge();
    const tab = readTabVerifier();
    land('social');

    expect(await handleOAuthCallback()).toBe(true);
    expect(sent[0].code_verifier).toBe(tab);
    expect(readTabVerifier()).toBeNull();
    expect(readCrossTabVerifier()).not.toBeNull();
  });
});

describe('handleOAuthCallback — no verifier', () => {
  it('leaves a one-time note that the link was opened elsewhere', async () => {
    const { takeLinkOpenedElsewhere } = await import('./oauth-callback');
    land('from-mail');

    expect(await handleOAuthCallback()).toBe(false);
    expect(sent).toHaveLength(0);
    expect(takeLinkOpenedElsewhere()).toBe(true);
    expect(takeLinkOpenedElsewhere()).toBe(false);
  });
});
