import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { IdentityError } from '@wegooli/identity-react';
import { ProfileManager } from './ProfileManager';

const state = {
  error: null as Error | null,
};

vi.mock('@wegooli/identity-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@wegooli/identity-react')>();
  return {
    ...actual,
    useProfile: vi.fn(() => ({
      profile: { email: 'a@example.com', phoneNumber: '', username: '', displayName: '홍길동' },
      isLoading: false,
      get error() {
        return state.error;
      },
      refresh: vi.fn(async () => undefined),
      startEmailChange: vi.fn(),
      confirmEmailChange: vi.fn(),
      startPhoneChange: vi.fn(async () => undefined),
      confirmPhoneChange: vi.fn(),
      setUsername: vi.fn(),
      setDisplayName: vi.fn(),
      removeIdentifier: vi.fn(),
    })),
  };
});

beforeEach(() => {
  state.error = null;
});

describe('ProfileManager', () => {
  it('sections 로 휴대폰 번호만 보여 줄 수 있다', () => {
    render(<ProfileManager sections={['phone']} />);
    expect(screen.getByText('휴대폰 번호')).toBeDefined();
    expect(screen.queryByText('Email')).toBeNull();
    expect(screen.queryByText('Username')).toBeNull();
    expect(screen.getByPlaceholderText('010-1234-5678')).toBeDefined();
  });

  it('다시 로그인이 필요하면 사람 말로 알리고 버튼을 준다', () => {
    state.error = new IdentityError('BFF request failed (403)', { code: 'reauth_required', status: 403 });
    const onReauth = vi.fn();
    render(<ProfileManager sections={['phone']} onReauthRequired={onReauth} />);
    expect(screen.getByRole('alert').textContent).toContain('다시 로그인한 뒤');
    expect(document.body.textContent).not.toContain('BFF request failed');
    fireEvent.click(screen.getByRole('button', { name: '다시 로그인' }));
    expect(onReauth).toHaveBeenCalled();
  });

  it('남의 번호는 그렇다고 말한다', () => {
    state.error = new IdentityError('x', { code: 'phone_in_use', status: 409 });
    render(<ProfileManager sections={['phone']} />);
    expect(screen.getByRole('alert').textContent).toContain('다른 계정에 등록돼');
    expect(screen.queryByRole('button', { name: '다시 로그인' })).toBeNull();
  });
});
