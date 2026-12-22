// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { IdentityProvider } from './IdentityProvider';
import { useIdentityContext } from '../context/IdentityContext';

let me: Record<string, unknown> = {};

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const body = url.includes('/api/auth/me') ? me : { allowPasskey: false, allowEmailOtp: true, allowedOauthProviders: [], ssoEnabled: false };
      return new Response(JSON.stringify(body), { status: 200 });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function Probe() {
  const c = useIdentityContext();
  return (
    <div data-testid="probe">
      {c.isLoaded ? `${String(c.mfaPending)}|${String(c.mfaPendingKind)}|${String(c.passwordChangePending)}|${String(c.isSignedIn)}` : 'loading'}
    </div>
  );
}

const PENDING_ME = { userKind: 'tenant', user: null, platformUser: null, organization: null };

describe('IdentityProvider — 잠긴 세션', () => {
  it.each([
    ['enroll', { ...PENDING_ME, mfaPending: true, mfaPendingKind: 'enroll' }, 'true|enroll|false|false'],
    ['challenge', { ...PENDING_ME, mfaPending: true, mfaPendingKind: 'challenge' }, 'true|challenge|false|false'],
    // 이유를 보내지 않는 옛 서버 — 확인으로 본다
    ['이유 없음', { ...PENDING_ME, mfaPending: true }, 'true|challenge|false|false'],
    ['새 비밀번호 대기', { ...PENDING_ME, passwordChangePending: true }, 'false|null|true|false'],
  ])('/me 의 %s 를 컨텍스트에 싣는다', async (_name, body, expected) => {
    me = body;
    render(
      <IdentityProvider publishableKey="pk_test" signInUrl={null}>
        <Probe />
      </IdentityProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe(expected));
  });
});
