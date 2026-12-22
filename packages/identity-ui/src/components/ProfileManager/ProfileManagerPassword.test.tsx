import type { ReactElement } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { IdentityContext, IdentityError, MockProvider } from '@wegooli/identity-react';
import type { IdentityContextValue } from '@wegooli/identity-react';
import { ProfileManager } from './ProfileManager';

const state = {
  error: null as Error | null,
  hasPassword: false,
};
const setPassword = vi.fn(async (_next: string, _current?: string) => undefined);
const removePassword = vi.fn(async () => undefined);

vi.mock('@wegooli/identity-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@wegooli/identity-react')>();
  return {
    ...actual,
    useProfile: vi.fn(() => ({
      profile: {
        email: 'a@example.com',
        phoneNumber: '',
        username: '',
        displayName: '홍길동',
        hasPassword: state.hasPassword,
      },
      isLoading: false,
      get error() {
        return state.error;
      },
      refresh: vi.fn(async () => undefined),
      startEmailChange: vi.fn(),
      confirmEmailChange: vi.fn(),
      startPhoneChange: vi.fn(),
      confirmPhoneChange: vi.fn(),
      setUsername: vi.fn(),
      setDisplayName: vi.fn(),
      removeIdentifier: vi.fn(),
      setPassword,
      removePassword,
    })),
  };
});

beforeEach(() => {
  state.error = null;
  state.hasPassword = false;
  setPassword.mockReset();
  setPassword.mockResolvedValue(undefined);
  removePassword.mockReset();
  removePassword.mockResolvedValue(undefined);
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});

function withPolicy(allowPassword: boolean, ui: ReactElement) {
  const base = { allowPasskey: false, allowEmailOtp: true, allowedOauthProviders: [], ssoEnabled: false };
  return (
    <MockProvider>
      <IdentityContext.Consumer>
        {(ctx) => (
          <IdentityContext.Provider
            value={{ ...(ctx as IdentityContextValue), authPolicy: { ...base, allowPassword } }}
          >
            {ui}
          </IdentityContext.Provider>
        )}
      </IdentityContext.Consumer>
    </MockProvider>
  );
}

async function submit() {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: '비밀번호 저장' }));
  });
}

describe('ProfileManager — 비밀번호 칸', () => {
  it('앱이 비밀번호를 받을 때만 기본 칸에 들어간다', () => {
    const { unmount } = render(withPolicy(false, <ProfileManager />));
    expect(screen.queryByText('비밀번호')).toBeNull();
    unmount();
    render(withPolicy(true, <ProfileManager />));
    expect(screen.getByText('비밀번호')).toBeDefined();
  });

  it('제공자 밖에서도 그려지고, 그때는 기본 칸에 없다', () => {
    render(<ProfileManager />);
    expect(screen.queryByText('비밀번호')).toBeNull();
  });

  it('비밀번호가 없으면 「비밀번호 설정」 — 지금 비밀번호를 묻지 않는다', async () => {
    render(<ProfileManager sections={['password']} />);
    expect(screen.queryByRole('button', { name: '비밀번호 지우기' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '비밀번호 설정' }));
    expect(screen.queryByLabelText('지금 비밀번호')).toBeNull();
    fireEvent.change(screen.getByLabelText('새 비밀번호'), { target: { value: 'long-enough-password' } });
    fireEvent.change(screen.getByLabelText('새 비밀번호 확인'), { target: { value: 'long-enough-password' } });
    await submit();
    expect(setPassword).toHaveBeenCalledWith('long-enough-password', undefined);
    expect(screen.getByRole('status').textContent).toBe('비밀번호를 저장했습니다.');
  });

  it('비밀번호가 있으면 「비밀번호 바꾸기」 — 지금 비밀번호를 함께 보낸다', async () => {
    state.hasPassword = true;
    render(<ProfileManager sections={['password']} />);
    fireEvent.click(screen.getByRole('button', { name: '비밀번호 바꾸기' }));
    const current = screen.getByLabelText('지금 비밀번호');
    expect(current.getAttribute('autocomplete')).toBe('current-password');
    fireEvent.change(current, { target: { value: 'old-password-1' } });
    fireEvent.change(screen.getByLabelText('새 비밀번호'), { target: { value: 'new-password-22' } });
    fireEvent.change(screen.getByLabelText('새 비밀번호 확인'), { target: { value: 'new-password-22' } });
    await submit();
    expect(setPassword).toHaveBeenCalledWith('new-password-22', 'old-password-1');
  });

  it('짧거나 확인이 다르면 보내지 않는다', async () => {
    render(<ProfileManager sections={['password']} />);
    fireEvent.click(screen.getByRole('button', { name: '비밀번호 설정' }));
    fireEvent.change(screen.getByLabelText('새 비밀번호'), { target: { value: 'short' } });
    fireEvent.change(screen.getByLabelText('새 비밀번호 확인'), { target: { value: 'short' } });
    await submit();
    expect(screen.getByRole('alert').textContent).toBe('비밀번호는 10자 이상이어야 합니다.');
    fireEvent.change(screen.getByLabelText('새 비밀번호'), { target: { value: 'long-enough-password' } });
    await submit();
    expect(screen.getByRole('alert').textContent).toContain('두 비밀번호가 서로 다릅니다');
    expect(setPassword).not.toHaveBeenCalled();
  });

  it('「비밀번호 지우기」는 확인을 받고 지운다', async () => {
    state.hasPassword = true;
    render(<ProfileManager sections={['password']} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '비밀번호 지우기' }));
    });
    expect(window.confirm).toHaveBeenCalled();
    expect(removePassword).toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toBe('비밀번호를 지웠습니다.');
  });

  it.each([
    ['last_sign_in_method', 409, '유일한 로그인 방법이라 지울 수 없습니다'],
    ['current_password_invalid', 400, '지금 비밀번호가 맞지 않습니다'],
    ['password_too_common', 400, '너무 흔한 비밀번호'],
    ['password_same_as_account', 400, '이메일 주소와 같은 비밀번호'],
    ['password_busy', 503, '잠시 뒤에 다시 시도해 주세요'],
  ])('%s 는 사람 말로 보여 준다', (code, status, text) => {
    state.error = new IdentityError(`BFF request failed (${status})`, { code, status });
    render(<ProfileManager sections={['password']} />);
    expect(screen.getByRole('alert').textContent).toContain(text);
    expect(document.body.textContent).not.toContain('BFF request failed');
  });

  it('다시 로그인이 필요하면(reauth_required) 버튼을 준다', () => {
    state.error = new IdentityError('BFF request failed (403)', { code: 'reauth_required', status: 403 });
    const onReauth = vi.fn();
    render(<ProfileManager sections={['password']} onReauthRequired={onReauth} />);
    expect(screen.getByRole('alert').textContent).toContain('다시 로그인한 뒤');
    fireEvent.click(screen.getByRole('button', { name: '다시 로그인' }));
    expect(onReauth).toHaveBeenCalled();
  });
});
