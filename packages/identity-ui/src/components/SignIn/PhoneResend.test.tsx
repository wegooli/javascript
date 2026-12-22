import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MockProvider } from '@wegooli/identity-react';
import { SignIn } from './SignIn';

// 문자 코드 다시 받기 — 서버는 같은 번호에 1분에 한 번만 보낸다(설계안 45번).
const send = vi.fn(async () => undefined);

vi.mock('@wegooli/identity-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@wegooli/identity-react')>();
  const idle = { isLoading: false, error: null };
  return {
    ...actual,
    useSignIn: vi.fn(() => ({ signIn: vi.fn(), ...idle })),
    useEmailOTP: vi.fn(() => ({ send: vi.fn(), verify: vi.fn(), ...idle })),
    usePhoneOTP: vi.fn(() => ({ send, verify: vi.fn(), ...idle })),
    useMagicLink: vi.fn(() => ({ send: vi.fn(), sentTo: null, reset: vi.fn(), ...idle })),
    usePasskey: vi.fn(() => ({ signInWithPasskey: vi.fn(), isAvailable: false, ...idle })),
  };
});

const POLICY = {
  allowPasskey: false,
  allowEmailOtp: true,
  allowedOauthProviders: [],
  ssoEnabled: false,
  allowedIdentifierKinds: ['phone' as const],
  primaryIdentifierKind: 'phone' as const,
};

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: false });
  send.mockClear();
  window.localStorage.clear();
});
afterEach(() => vi.useRealTimers());

describe('문자 코드 다시 받기', () => {
  it('보낸 뒤 60초 동안 잠기고, 지나면 다시 보낸다', async () => {
    render(
      <MockProvider>
        <SignIn authPolicy={POLICY} />
      </MockProvider>,
    );
    expect(screen.getByPlaceholderText('010-1234-5678')).toBeDefined();
    fireEvent.change(screen.getByLabelText('휴대폰 번호'), { target: { value: '010-1234-5678' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /계속/ }));
    });
    expect(send).toHaveBeenCalledTimes(1);
    // 등록 여부를 단정하지 않는 안내
    expect(document.body.textContent).toContain('등록돼 있다면');

    const waiting = screen.getByRole('button', { name: /초 뒤에 다시 받을 수 있습니다/ });
    expect((waiting as HTMLButtonElement).disabled).toBe(true);

    await act(async () => {
      vi.advanceTimersByTime(61_000);
    });
    const ready = screen.getByRole('button', { name: '코드 다시 받기' });
    expect((ready as HTMLButtonElement).disabled).toBe(false);
    await act(async () => {
      fireEvent.click(ready);
    });
    expect(send).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('button', { name: /초 뒤에 다시 받을 수 있습니다/ })).toBeDefined();
  });
});
