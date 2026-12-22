// @vitest-environment jsdom
import { useEffect } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup, waitFor } from '@testing-library/react';
import { IdentityProvider } from './IdentityProvider';
import { bffClient, configureBffClient } from '../api/bff-client';

let calls: string[] = [];

beforeEach(() => {
  calls = [];
  window.localStorage.clear();
  configureBffClient(''); // 앞 시험이 남긴 주소를 지운다 — 처음 여는 페이지와 같게
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      calls.push(url);
      return new Response('{}', { status: 200 });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** 처음 그려지자마자 BFF 를 부르는 자식 (ProfileManager · PhoneEnrollment 이 이렇게 한다) */
function CallsOnMount() {
  useEffect(() => {
    void bffClient.get('/api/auth/profile').catch(() => {});
  }, []);
  return null;
}

describe('IdentityProvider — 주소 설정 순서', () => {
  it('자식이 처음 그려지자마자 부르는 요청도 BFF 주소로 간다', async () => {
    render(
      <IdentityProvider bffBaseUrl="https://bff.example" publishableKey="pk_test">
        <CallsOnMount />
      </IdentityProvider>,
    );
    await waitFor(() => expect(calls.some((u) => u.includes('/api/auth/profile'))).toBe(true));
    const profile = calls.filter((u) => u.includes('/api/auth/profile'));
    expect(profile).toEqual(['https://bff.example/api/auth/profile']);
  });
});
