// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePassword } from './usePassword';
import { configureBffClient, readAccessToken } from '../api/bff-client';
import { IdentityError } from '../api/errors';

type Call = { url: string; method: string; body: unknown };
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
      });
      return new Response(JSON.stringify(reply.body), { status: reply.status });
    }),
  );
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: {
      ...realLocation,
      get href() {
        return assigned || 'https://app.example.com/sign-in';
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

describe('usePassword.signIn', () => {
  it('끝까지 됐으면 열쇠를 남기고 서버가 준 주소로 간다', async () => {
    reply = {
      status: 200,
      body: { status: 'ok', redirectUrl: '/', mfaState: 'complete', passwordChangeRequired: false, access_token: 'tok' },
    };
    const { result } = renderHook(() => usePassword());
    let res: unknown;
    await act(async () => {
      res = await result.current.signIn('a@example.com', 'correct horse');
    });
    expect(calls[0]).toMatchObject({
      url: 'https://bff.example.com/api/auth/password/sign-in',
      method: 'POST',
      body: { identifier: 'a@example.com', password: 'correct horse' },
    });
    expect(readAccessToken()).toBe('tok');
    expect(assigned).toBe('/');
    expect(res).toMatchObject({ mfaState: 'complete' });
  });

  it.each([
    ['2단계 인증이 남았을 때', { mfaState: 'challenge', passwordChangeRequired: false }],
    ['인증 앱 등록이 남았을 때', { mfaState: 'enroll', passwordChangeRequired: false }],
    ['새 비밀번호가 필요할 때', { mfaState: 'complete', passwordChangeRequired: true }],
  ])('%s — 이동하지 않고 결과를 돌려준다 (열쇠는 남긴다)', async (_name, rest) => {
    reply = { status: 200, body: { status: 'ok', redirectUrl: '/', access_token: 'tok', ...rest } };
    const { result } = renderHook(() => usePassword());
    let res: unknown;
    await act(async () => {
      res = await result.current.signIn('a@example.com', 'temp-password');
    });
    expect(assigned).toBe('');
    expect(readAccessToken()).toBe('tok');
    expect(res).toMatchObject(rest);
  });

  it('틀린 비밀번호(401)는 세션 만료로 다루지 않는다 — 이동하지 않고, 열쇠도 그대로', async () => {
    window.localStorage.setItem('wg_access_token', 'keep-me');
    reply = { status: 401, body: { error: 'invalid_credentials' } };
    const { result } = renderHook(() => usePassword());
    let caught: unknown;
    await act(async () => {
      caught = await result.current.signIn('a@example.com', 'wrong').catch((e: unknown) => e);
    });
    expect(caught).toBeInstanceOf(IdentityError);
    expect((caught as IdentityError).code).toBe('invalid_credentials');
    expect((result.current.error as IdentityError).code).toBe('invalid_credentials');
    expect(assigned).toBe('');
    expect(readAccessToken()).toBe('keep-me');
  });

  it('다른 401 은 예전처럼 세션 만료다', async () => {
    reply = { status: 401, body: { error: 'unauthorized' } };
    const { result } = renderHook(() => usePassword());
    let caught: unknown;
    await act(async () => {
      caught = await result.current.setPassword('a-new-password').catch((e: unknown) => e);
    });
    expect((caught as IdentityError).code).toBe('session_expired');
    expect(assigned).toBe('/sign-in');
  });
});

describe('usePassword — 임시 비밀번호 · 정하기 · 지우기', () => {
  it('임시 비밀번호 요청은 식별자와 받을 곳을 보낸다', async () => {
    reply = { status: 200, body: { status: 'ok' } };
    const { result } = renderHook(() => usePassword());
    await act(async () => {
      await result.current.requestTemporary('010-1234-5678', 'sms');
    });
    expect(calls[0]).toMatchObject({
      url: 'https://bff.example.com/api/auth/password/temporary',
      method: 'POST',
      body: { identifier: '010-1234-5678', channel: 'sms' },
    });
  });

  it('임시 비밀번호 요청이 너무 잦으면 기다릴 시간을 함께 던진다', async () => {
    reply = { status: 429, body: { error: 'rate_limited', retryAfter: 42 } };
    const { result } = renderHook(() => usePassword());
    let caught: unknown;
    await act(async () => {
      caught = await result.current.requestTemporary('a@example.com', 'email').catch((e: unknown) => e);
    });
    expect((caught as IdentityError).code).toBe('rate_limited');
    expect((caught as IdentityError).retryAfter).toBe(42);
  });

  it('지금 비밀번호는 줄 때만 보낸다', async () => {
    reply = { status: 200, body: { status: 'ok' } };
    const { result } = renderHook(() => usePassword());
    await act(async () => {
      await result.current.setPassword('new-password-1');
      await result.current.setPassword('new-password-2', 'old-password');
    });
    expect(calls[0]).toMatchObject({ method: 'PUT', body: { newPassword: 'new-password-1' } });
    expect(calls[0].body).not.toHaveProperty('currentPassword');
    expect(calls[1]).toMatchObject({
      url: 'https://bff.example.com/api/auth/profile/password',
      method: 'PUT',
      body: { newPassword: 'new-password-2', currentPassword: 'old-password' },
    });
  });

  it('규칙에 어긋난 비밀번호는 코드로 알린다', async () => {
    reply = { status: 400, body: { error: 'password_too_common' } };
    const { result } = renderHook(() => usePassword());
    let caught: unknown;
    await act(async () => {
      caught = await result.current.setPassword('password123').catch((e: unknown) => e);
    });
    expect((caught as IdentityError).code).toBe('password_too_common');
  });

  it('지우기는 지웠는지를 돌려주고, 마지막 수단이면 거절된다', async () => {
    reply = { status: 200, body: { status: 'ok', removed: true } };
    const { result } = renderHook(() => usePassword());
    let res: unknown;
    await act(async () => {
      res = await result.current.removePassword();
    });
    expect(calls[0]).toMatchObject({ method: 'DELETE', url: 'https://bff.example.com/api/auth/profile/password' });
    expect(res).toEqual({ removed: true });

    reply = { status: 409, body: { error: 'last_sign_in_method' } };
    let caught: unknown;
    await act(async () => {
      caught = await result.current.removePassword().catch((e: unknown) => e);
    });
    expect((caught as IdentityError).code).toBe('last_sign_in_method');
  });
});
