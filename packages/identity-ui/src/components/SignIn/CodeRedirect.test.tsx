import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MockProvider } from '@wegooli/identity-react';
import type { OrgAuthPolicy } from '@wegooli/identity-types';
import { SignIn } from './SignIn';

// 코드 로그인은 서버가 redirectUrl "/" 로 답한다. 앱이 <SignIn redirectUrl> 을 줬으면
// 훅이 "/" 로 먼저 옮기지 않고 그 주소로 가야 한다(비밀번호 길과 같게).
const hooks = vi.hoisted(() => ({ verify: vi.fn(async () => ({ status: 'ok', redirectUrl: '/' })) }));
vi.mock('@wegooli/identity-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@wegooli/identity-react')>();
  const idle = { isLoading: false, error: null };
  return {
    ...actual,
    useSignIn: vi.fn(() => ({ signIn: vi.fn(), ...idle })),
    useEmailOTP: vi.fn(() => ({ send: vi.fn(async () => undefined), verify: hooks.verify, ...idle })),
    usePhoneOTP: vi.fn(() => ({ send: vi.fn(async () => undefined), verify: vi.fn(), ...idle })),
    useMagicLink: vi.fn(() => ({ send: vi.fn(), sentTo: null, reset: vi.fn(), ...idle })),
    usePasskey: vi.fn(() => ({ signInWithPasskey: vi.fn(), isAvailable: false, ...idle })),
  };
});

const POLICY: OrgAuthPolicy = { allowPasskey: false, allowEmailOtp: true, allowedOauthProviders: [], ssoEnabled: false };
const realLocation = window.location;
let assigned = '';

beforeEach(() => {
  assigned = '';
  hooks.verify.mockClear();
  window.localStorage.clear();
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: {
      ...realLocation,
      origin: 'https://app.example.com',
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
  Object.defineProperty(window, 'location', { configurable: true, value: realLocation });
});

async function signInWithCode(redirectUrl?: string) {
  render(
    <MockProvider>
      <SignIn authPolicy={POLICY} redirectUrl={redirectUrl} />
    </MockProvider>,
  );
  const email = screen.getByPlaceholderText('you@example.com');
  fireEvent.change(email, { target: { value: 'a@example.com' } });
  await act(async () => {
    fireEvent.submit(email.closest('form')!);
  });
  const code = await screen.findByPlaceholderText('123456');
  fireEvent.change(code, { target: { value: '123456' } });
  await act(async () => {
    fireEvent.submit(code.closest('form')!);
  });
}

describe('SignIn — 코드 로그인 뒤 이동', () => {
  it('redirectUrl 을 주면 훅이 옮기지 않고 그 주소로 간다', async () => {
    await signInWithCode('/home');
    expect(hooks.verify).toHaveBeenCalledWith('a@example.com', '123456', { redirect: false });
    expect(assigned).toBe('/home');
  });

  it('redirectUrl 이 없으면 예전처럼 서버 답을 따른다', async () => {
    await signInWithCode();
    expect(hooks.verify).toHaveBeenCalledWith('a@example.com', '123456', undefined);
  });
});
