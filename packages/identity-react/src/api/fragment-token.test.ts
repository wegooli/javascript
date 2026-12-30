// @vitest-environment jsdom

import { describe, it, expect, beforeEach } from 'vitest';
import { discardAccessTokenFragment } from './fragment-token';

const STORAGE_KEY = 'wg_access_token';

function visit(url: string): void {
  window.history.replaceState({}, '', url);
}

describe('discardAccessTokenFragment', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    visit('/');
  });

  it('never stores a session found in the fragment', () => {
    // A link anyone can craft: storing this would sign the visitor into the
    // crafter's account.
    visit('/#access_token=attacker');

    expect(discardAccessTokenFragment()).toBe(true);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('keeps the session already stored', () => {
    window.localStorage.setItem(STORAGE_KEY, 'mine');
    visit('/#access_token=attacker');

    discardAccessTokenFragment();

    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('mine');
  });

  it('scrubs the token from the address bar and keeps the rest', () => {
    visit('/welcome?ref=email#access_token=x&tab=profile');

    discardAccessTokenFragment();

    expect(window.location.pathname).toBe('/welcome');
    expect(window.location.search).toBe('?ref=email');
    expect(window.location.hash).toBe('#tab=profile');
  });

  it('leaves a hash-router path untouched', () => {
    visit('/#/settings');

    expect(discardAccessTokenFragment()).toBe(false);
    expect(window.location.hash).toBe('#/settings');
  });

  it('ignores a fragment that carries no token', () => {
    visit('/#state=abc');

    expect(discardAccessTokenFragment()).toBe(false);
    expect(window.location.hash).toBe('#state=abc');
  });
});
