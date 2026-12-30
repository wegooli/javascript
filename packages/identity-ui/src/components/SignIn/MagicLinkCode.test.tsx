import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MockProvider, LINK_OPENED_ELSEWHERE_EVENT } from '@wegooli/identity-react';
import { SignIn } from './SignIn';

const verifyOTP = vi.fn().mockResolvedValue(undefined);

vi.mock('@wegooli/identity-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@wegooli/identity-react')>();
  const idle = { send: vi.fn(), verify: vi.fn(), isLoading: false, error: null };
  return {
    ...actual,
    useSignIn: vi.fn(() => ({ signIn: vi.fn(), isLoading: false, error: null })),
    useEmailOTP: vi.fn(() => ({ ...idle, verify: verifyOTP })),
    usePhoneOTP: vi.fn(() => idle),
    // The panel after "send link" — sentTo set until reset() is called.
    useMagicLink: vi.fn(() => {
      const [sentTo, setSentTo] = React.useState<string | null>('a@example.com');
      return { send: vi.fn(), sentTo, reset: () => setSentTo(null), isLoading: false, error: null };
    }),
    usePasskey: vi.fn(() => ({ signInWithPasskey: vi.fn(), isAvailable: false, isLoading: false, error: null })),
  };
});

const POLICY = { allowPasskey: false, allowEmailOtp: true, allowMagicLink: true, allowedOauthProviders: [], ssoEnabled: false };

describe('SignIn — magic link read on another device', () => {
  beforeEach(() => {
    verifyOTP.mockClear();
    window.sessionStorage.clear();
  });

  it('the sent panel leads to the code from the same mail', async () => {
    render(<MockProvider><SignIn authPolicy={POLICY} /></MockProvider>);

    fireEvent.click(screen.getByText(/메일 속 코드 입력/));
    fireEvent.change(screen.getByLabelText('일회용 코드'), { target: { value: '123456' } });
    fireEvent.submit(screen.getByLabelText('일회용 코드').closest('form')!);

    await waitFor(() => expect(verifyOTP).toHaveBeenCalled());
    expect(verifyOTP.mock.calls[0][1]).toBe('123456');
  });

  it('explains a link that came back to a browser that did not ask', async () => {
    render(<MockProvider><SignIn authPolicy={POLICY} /></MockProvider>);
    expect(screen.queryByRole('status')).toBeNull();

    // The provider leaves its note after SignIn has mounted.
    act(() => {
      window.sessionStorage.setItem('wg_link_opened_elsewhere', '1');
      window.dispatchEvent(new Event(LINK_OPENED_ELSEWHERE_EVENT));
    });

    expect(screen.getByRole('status').textContent).toContain('요청한 브라우저에서만');
    // Shown once: the note is spent.
    expect(window.sessionStorage.getItem('wg_link_opened_elsewhere')).toBeNull();
  });
});
