import { describe, it, expect } from 'vitest';
import { isSessionEnded, INITIAL_ME_RETRY_DELAYS_MS } from './me-failure';
import { IdentityError } from './errors';

describe('isSessionEnded', () => {
  it('401 is the only answer that ends the session', () => {
    expect(isSessionEnded(new IdentityError('expired', { status: 401 }))).toBe(true);
  });

  it.each([502, 503, 504, 500, 429])('a %i from the server is not a sign-out', (status) => {
    // 서버를 교체하는 동안 로드밸런서가 내는 502 가 실제로 콘솔을 로그인
    // 화면으로 보냈다.
    expect(isSessionEnded(new IdentityError(`failed (${status})`, { status }))).toBe(false);
  });

  it('a network failure (fetch rejects with TypeError) is not a sign-out', () => {
    expect(isSessionEnded(new TypeError('Failed to fetch'))).toBe(false);
  });

  it('an error with no status is not a sign-out', () => {
    expect(isSessionEnded(new IdentityError('unknown'))).toBe(false);
    expect(isSessionEnded(undefined)).toBe(false);
  });
});

describe('INITIAL_ME_RETRY_DELAYS_MS', () => {
  it('gives up within a few seconds, so a real outage still shows the signed-out UI', () => {
    const total = INITIAL_ME_RETRY_DELAYS_MS.reduce((a, b) => a + b, 0);
    expect(total).toBeLessThanOrEqual(5000);
    expect(INITIAL_ME_RETRY_DELAYS_MS.length).toBeGreaterThan(0);
  });
});
