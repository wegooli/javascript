import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { IdentityError } from '@wegooli/identity-react';
import { PasswordChange } from './PasswordChange';

const state = { error: null as Error | null };
const setPassword = vi.fn(async (_next: string) => undefined);

vi.mock('@wegooli/identity-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@wegooli/identity-react')>();
  return {
    ...actual,
    usePassword: vi.fn(() => ({
      signIn: vi.fn(),
      requestTemporary: vi.fn(),
      setPassword,
      removePassword: vi.fn(),
      isLoading: false,
      get error() {
        return state.error;
      },
    })),
  };
});

beforeEach(() => {
  state.error = null;
  setPassword.mockClear();
});

function fill(next: string, confirm: string) {
  fireEvent.change(screen.getByLabelText('새 비밀번호'), { target: { value: next } });
  fireEvent.change(screen.getByLabelText('새 비밀번호 확인'), { target: { value: confirm } });
  return act(async () => {
    fireEvent.click(screen.getByRole('button', { name: '비밀번호 저장' }));
  });
}

describe('PasswordChange', () => {
  it('입력하는 동안 길이를 알려 준다', () => {
    render(<PasswordChange />);
    expect(screen.getByText('10자 이상 넣어 주세요. 지금 0자입니다.')).toBeDefined();
    fireEvent.change(screen.getByLabelText('새 비밀번호'), { target: { value: 'abcd' } });
    expect(screen.getByText('10자 이상 넣어 주세요. 지금 4자입니다.')).toBeDefined();
  });

  it('10자보다 짧으면 서버에 묻지 않고 알린다', async () => {
    render(<PasswordChange />);
    await fill('short', 'short');
    expect(screen.getByRole('alert').textContent).toBe('비밀번호는 10자 이상이어야 합니다.');
    expect(setPassword).not.toHaveBeenCalled();
  });

  it('확인 칸이 다르면 서버에 묻지 않고 알린다', async () => {
    render(<PasswordChange />);
    await fill('long-enough-password', 'long-enough-passw0rd');
    expect(screen.getByRole('alert').textContent).toContain('두 비밀번호가 서로 다릅니다');
    expect(setPassword).not.toHaveBeenCalled();
  });

  it('맞으면 저장하고 onSuccess 를 부른다', async () => {
    const onSuccess = vi.fn();
    render(<PasswordChange onSuccess={onSuccess} />);
    await fill('long-enough-password', 'long-enough-password');
    expect(setPassword).toHaveBeenCalledWith('long-enough-password');
    expect(onSuccess).toHaveBeenCalled();
  });

  it('서버가 거절한 이유를 사람 말로 보여 준다', () => {
    state.error = new IdentityError('BFF request failed (400)', { code: 'password_too_common', status: 400 });
    render(<PasswordChange />);
    expect(screen.getByRole('alert').textContent).toContain('너무 흔한 비밀번호');
    expect(document.body.textContent).not.toContain('BFF request failed');
  });

  it('건너뛰기는 onSkip 을 줄 때만 보인다', () => {
    const { rerender } = render(<PasswordChange purpose="sign-up" />);
    expect(screen.getByText('비밀번호 정하기')).toBeDefined();
    expect(screen.queryByRole('button', { name: '건너뛰기' })).toBeNull();
    const onSkip = vi.fn();
    rerender(<PasswordChange purpose="sign-up" onSkip={onSkip} />);
    fireEvent.click(screen.getByRole('button', { name: '건너뛰기' }));
    expect(onSkip).toHaveBeenCalled();
  });
});
