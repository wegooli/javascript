// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePhoneEnrollment } from './usePhoneEnrollment';
import { configureBffClient, readAccessToken } from '../api/bff-client';
import { IdentityError } from '../api/errors';

type Call = { url: string; method: string; body: unknown; headers: Record<string, string> };
let calls: Call[] = [];
let reply: { status: number; body: unknown } = { status: 200, body: {} };

const realLocation = window.location;
let assigned = '';

beforeEach(() => {
  calls = [];
  assigned = '';
  window.localStorage.clear();
  window.sessionStorage.clear();
  configureBffClient('https://bff.example.com', 'pk_test', '/sign-in');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({
        url,
        method: init.method ?? 'GET',
        body: init.body ? JSON.parse(init.body as string) : undefined,
        headers: (init.headers ?? {}) as Record<string, string>,
      });
      return new Response(JSON.stringify(reply.body), { status: reply.status });
    }),
  );
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: {
      ...realLocation,
      get href() {
        return assigned || 'https://app.example.com/enroll';
      },
      set href(v: string) {
        assigned = v;
      },
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  Object.defineProperty(window, 'location', { configurable: true, value: realLocation });
});

async function caught(p: Promise<unknown>): Promise<IdentityError> {
  const e = await p.catch((err: unknown) => err);
  expect(e).toBeInstanceOf(IdentityError);
  return e as IdentityError;
}

describe('usePhoneEnrollment', () => {
  it('inspect 는 토큰을 본문으로 보내고 발급키를 붙인다', async () => {
    reply = { status: 200, body: { valid: true, expiresAt: '2026-12-23T00:00:00Z', maskedEmail: 'a***@example.com' } };
    const { result } = renderHook(() => usePhoneEnrollment('tok-123'));
    let res: unknown;
    await act(async () => {
      res = await result.current.inspect();
    });
    expect(calls[0]).toMatchObject({
      url: 'https://bff.example.com/api/auth/phone-enrollment/inspect',
      method: 'POST',
      body: { token: 'tok-123' },
    });
    expect(calls[0].headers['X-Platform-Publishable-Key']).toBe('pk_test');
    expect(res).toMatchObject({ valid: true, maskedEmail: 'a***@example.com' });
  });

  it('쓸 수 없는 링크는 enrollment_invalid 로 거절되고, 오류 문장에 토큰이 없다', async () => {
    reply = { status: 404, body: { error: 'enrollment_invalid' } };
    const { result } = renderHook(() => usePhoneEnrollment('secret-token-value'));
    let e!: IdentityError;
    await act(async () => {
      e = await caught(result.current.inspect());
    });
    expect(e.code).toBe('enrollment_invalid');
    expect(e.message).not.toContain('secret-token-value');
    expect((result.current.error as IdentityError).code).toBe('enrollment_invalid');
  });

  it('send 는 토큰과 번호를 보내고, 남의 번호면 phone_in_use · 잦으면 retryAfter', async () => {
    reply = { status: 200, body: { status: 'ok' } };
    const { result } = renderHook(() => usePhoneEnrollment('tok'));
    await act(async () => {
      await result.current.send('010-1234-5678');
    });
    expect(calls[0]).toMatchObject({
      url: 'https://bff.example.com/api/auth/phone-enrollment/send',
      body: { token: 'tok', phone: '010-1234-5678' },
    });

    reply = { status: 409, body: { error: 'phone_in_use' } };
    let e!: IdentityError;
    await act(async () => {
      e = await caught(result.current.send('010-1234-5678'));
    });
    expect(e.code).toBe('phone_in_use');

    reply = { status: 429, body: { error: 'rate_limited', retryAfter: 37 } };
    await act(async () => {
      e = await caught(result.current.send('010-1234-5678'));
    });
    expect(e.code).toBe('rate_limited');
    expect(e.retryAfter).toBe(37);
  });

  it('verify 가 끝까지 됐으면 열쇠를 남기고 서버가 준 주소로 간다', async () => {
    reply = { status: 200, body: { status: 'ok', redirectUrl: '/home', mfaState: 'complete', access_token: 'at' } };
    const { result } = renderHook(() => usePhoneEnrollment('tok'));
    await act(async () => {
      await result.current.verify('010-1234-5678', '123456');
    });
    expect(calls[0]).toMatchObject({
      url: 'https://bff.example.com/api/auth/phone-enrollment/verify',
      body: { token: 'tok', phone: '010-1234-5678', code: '123456' },
    });
    expect(readAccessToken()).toBe('at');
    expect(assigned).toBe('/home');
  });

  it.each(['challenge', 'enroll'])('2단계 인증(%s)이 남았으면 이동하지 않고 결과를 돌려준다', async (mfaState) => {
    reply = { status: 200, body: { status: 'ok', redirectUrl: '/', mfaState, access_token: 'at' } };
    const { result } = renderHook(() => usePhoneEnrollment('tok'));
    let res: unknown;
    await act(async () => {
      res = await result.current.verify('010-1234-5678', '123456');
    });
    expect(assigned).toBe('');
    expect(readAccessToken()).toBe('at');
    expect(res).toMatchObject({ mfaState });
  });

  it('{ redirect: false } 면 끝까지 됐어도 이동하지 않는다', async () => {
    reply = { status: 200, body: { status: 'ok', redirectUrl: '/', mfaState: 'complete' } };
    const { result } = renderHook(() => usePhoneEnrollment('tok'));
    await act(async () => {
      await result.current.verify('010-1234-5678', '123456', { redirect: false });
    });
    expect(assigned).toBe('');
  });

  it('틀린 코드(401 enrollment_failed)는 세션 만료로 다루지 않는다 — 이동하지 않고, 열쇠도 그대로', async () => {
    window.localStorage.setItem('wg_access_token', 'keep-me');
    reply = { status: 401, body: { error: 'enrollment_failed' } };
    const { result } = renderHook(() => usePhoneEnrollment('tok'));
    let e!: IdentityError;
    await act(async () => {
      e = await caught(result.current.verify('010-1234-5678', '000000'));
    });
    expect(e.code).toBe('enrollment_failed');
    expect(assigned).toBe('');
    expect(readAccessToken()).toBe('keep-me');
  });

  it('같은 코드라도 다른 창구의 401 은 예전처럼 세션 만료다', async () => {
    window.localStorage.setItem('wg_access_token', 'stale');
    reply = { status: 401, body: { error: 'enrollment_failed' } };
    const { result } = renderHook(() => usePhoneEnrollment('tok'));
    let e!: IdentityError;
    await act(async () => {
      e = await caught(result.current.inspect());
    });
    expect(e.code).toBe('session_expired');
    expect(assigned).toBe('/sign-in');
    expect(readAccessToken()).toBeNull();
  });
});
