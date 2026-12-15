// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { isSessionOnly, setKeepSignedIn } from './keep-signed-in';
import { readAccessToken, writeAccessToken, clearAccessToken } from './bff-client';
import { readLastMethod, rememberLastMethod, stashPendingMethod, promotePendingMethod } from './last-method';

describe('keep signed in', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('keeps today’s behaviour when nothing was chosen', () => {
    expect(isSessionOnly()).toBe(false);
    writeAccessToken('t1');
    expect(window.localStorage.getItem('wg_access_token')).toBe('t1');
    rememberLastMethod('email_otp');
    expect(readLastMethod()).toBe('email_otp');
  });

  it('unchecked: the token lives only as long as the browser', () => {
    setKeepSignedIn(false);
    writeAccessToken('t2');
    expect(window.localStorage.getItem('wg_access_token')).toBeNull();
    expect(window.sessionStorage.getItem('wg_access_token')).toBe('t2');
    expect(readAccessToken()).toBe('t2');
    clearAccessToken();
    expect(readAccessToken()).toBeNull();
  });

  it('unchecked: a token left over from a kept session is replaced, not kept beside', () => {
    window.localStorage.setItem('wg_access_token', 'old');
    setKeepSignedIn(false);
    writeAccessToken('new');
    expect(window.localStorage.getItem('wg_access_token')).toBeNull();
    expect(readAccessToken()).toBe('new');
  });

  it('unchecked: leaves no "last used" mark and wipes the previous person’s', () => {
    rememberLastMethod('oauth:google');
    setKeepSignedIn(false);
    rememberLastMethod('email_otp');
    expect(readLastMethod()).toBeNull();
    stashPendingMethod('oauth:google');
    expect(promotePendingMethod()).toBeNull();
    expect(readLastMethod()).toBeNull();
  });

  it('checking it again restores the remembered behaviour', () => {
    setKeepSignedIn(false);
    setKeepSignedIn(true);
    expect(isSessionOnly()).toBe(false);
  });
});
