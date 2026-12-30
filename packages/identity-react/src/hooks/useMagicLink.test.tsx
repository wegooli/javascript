// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useMagicLink } from './useMagicLink';
import { configureBffClient } from '../api/bff-client';
import { computeChallengeFromVerifier, readPKCEVerifier } from '../api/pkce';

let bodies: Record<string, unknown>[] = [];

beforeEach(() => {
  bodies = [];
  window.localStorage.clear();
  window.sessionStorage.clear();
  configureBffClient('https://bff.example.com', 'pk_test', '/sign-in');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(init.body as string));
      return new Response('{"status":"ok"}', { status: 200 });
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

describe('useMagicLink', () => {
  it('binds the link to this browser with a PKCE challenge', async () => {
    const { result } = renderHook(() => useMagicLink());
    await act(() => result.current.send('a@example.com', 'https://app.example.com/home'));

    const body = bodies[0];
    expect(body.code_challenge_method).toBe('S256');
    // The verifier waits where the new tab the mail client opens can read it.
    const verifier = readPKCEVerifier();
    expect(JSON.parse(window.localStorage.getItem('wg_pkce_verifier_ml')!).v).toBe(verifier);
    expect(body.code_challenge).toBe(await computeChallengeFromVerifier(verifier!));
  });
});
