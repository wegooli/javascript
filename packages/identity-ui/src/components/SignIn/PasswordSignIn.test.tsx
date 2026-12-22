import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { IdentityContext, MockProvider, IdentityError as actual_IdentityError } from '@wegooli/identity-react';
import type { IdentityContextValue } from '@wegooli/identity-react';
import type { OrgAuthPolicy } from '@wegooli/identity-types';
import { SignIn } from './SignIn';

// 비밀번호 로그인(설계안 46번). usePassword 는 흉내 내지 않고 진짜를 쓴다 —
// 서버 답(fetch)만 바꿔 끼워, 화면 → 훅 → 요청이 한 줄로 이어지는지 본다.
// 코드 쪽 훅이 오류를 쥐고 있는 상황을 흉내 낼 때 쓴다.
const codeHook = vi.hoisted(() => ({ error: null as Error | null }));

vi.mock('@wegooli/identity-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@wegooli/identity-react')>();
  const idle = { isLoading: false, error: null };
  return {
    ...actual,
    useSignIn: vi.fn(() => ({ signIn: vi.fn(), ...idle })),
    useEmailOTP: vi.fn(() => ({
      send: vi.fn(async () => undefined),
      verify: vi.fn(),
      isLoading: false,
      get error() {
        return codeHook.error;
      },
    })),
    usePhoneOTP: vi.fn(() => ({ send: vi.fn(async () => undefined), verify: vi.fn(), ...idle })),
    useMagicLink: vi.fn(() => ({ send: vi.fn(), sentTo: null, reset: vi.fn(), ...idle })),
    usePasskey: vi.fn(() => ({ signInWithPasskey: vi.fn(), isAvailable: false, ...idle })),
  };
});

const BASE: OrgAuthPolicy = {
  allowPasskey: false,
  allowEmailOtp: true,
  allowedOauthProviders: [],
  ssoEnabled: false,
};
const WITH_PASSWORD: OrgAuthPolicy = { ...BASE, allowPassword: true };

type Call = { url: string; method: string; body: unknown };
let calls: Call[] = [];
let replies: Record<string, { status: number; body: unknown }> = {};

const realLocation = window.location;
let assigned = '';

beforeEach(() => {
  calls = [];
  replies = {};
  assigned = '';
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, method: init.method ?? 'GET', body: init.body ? JSON.parse(init.body as string) : undefined });
      const r = Object.entries(replies).find(([path]) => url.endsWith(path))?.[1] ?? { status: 200, body: {} };
      return new Response(JSON.stringify(r.body), { status: r.status });
    }),
  );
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
  vi.unstubAllGlobals();
  Object.defineProperty(window, 'location', { configurable: true, value: realLocation });
});

function ctx(over: Partial<IdentityContextValue>): IdentityContextValue {
  return {
    isLoaded: true,
    isSignedIn: false,
    userKind: null,
    userId: null,
    user: null,
    platformUser: null,
    workspace: null,
    organization: null,
    organizations: [],
    activeOrganization: null,
    switchOrganization: async () => undefined,
    memberships: [],
    authPolicy: null,
    mfaPending: false,
    mfaPendingKind: null,
    passwordChangePending: false,
    getToken: async () => null,
    signOut: async () => undefined,
    ...over,
  };
}

function signInWithPassword(identifier: string, password: string) {
  fireEvent.click(screen.getByRole('button', { name: '비밀번호로 로그인' }));
  fireEvent.change(screen.getByLabelText('이메일 주소'), { target: { value: identifier } });
  fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: password } });
  return act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /^로그인/ }));
  });
}

describe('비밀번호 로그인 — 전환 버튼', () => {
  it('allowPassword 가 없으면 비밀번호 쪽이 보이지 않는다', () => {
    render(<MockProvider><SignIn authPolicy={BASE} /></MockProvider>);
    expect(screen.queryByRole('button', { name: '비밀번호로 로그인' })).toBeNull();
    expect(screen.queryByLabelText('비밀번호')).toBeNull();
  });

  it('allowPassword 면 전환 버튼이 생기고, 누르면 비밀번호 칸이 열린다', () => {
    render(<MockProvider><SignIn authPolicy={WITH_PASSWORD} /></MockProvider>);
    expect(screen.queryByLabelText('비밀번호')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '비밀번호로 로그인' }));
    const pw = screen.getByLabelText('비밀번호');
    expect(pw.getAttribute('type')).toBe('password');
    expect(pw.getAttribute('autocomplete')).toBe('current-password');
    expect(screen.getByLabelText('이메일 주소').getAttribute('autocomplete')).toBe('username');
    // 돌아가기
    fireEvent.click(screen.getByRole('button', { name: '코드로 받기' }));
    expect(screen.queryByLabelText('비밀번호')).toBeNull();
  });

  it('코드 로그인이 꺼진 앱이면 전환 없이 비밀번호 칸만 보인다', () => {
    render(<MockProvider><SignIn authPolicy={{ ...WITH_PASSWORD, allowEmailOtp: false }} /></MockProvider>);
    expect(screen.getByLabelText('비밀번호')).toBeDefined();
    expect(screen.queryByRole('button', { name: '코드로 받기' })).toBeNull();
  });

  it('사용자 이름도 받는 앱이면 아이디 칸이 이메일 모양을 강요하지 않는다', () => {
    render(
      <MockProvider>
        <SignIn authPolicy={{ ...WITH_PASSWORD, allowedIdentifierKinds: ['email', 'username'] }} />
      </MockProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: '비밀번호로 로그인' }));
    expect(screen.getByLabelText('이메일 또는 아이디').getAttribute('type')).toBe('text');
  });
});

describe('비밀번호 로그인 — 보내기와 답', () => {
  it('아이디와 비밀번호를 보내고, 끝까지 됐으면 이동한다', async () => {
    replies['/api/auth/password/sign-in'] = {
      status: 200,
      body: { status: 'ok', redirectUrl: '/', mfaState: 'complete', passwordChangeRequired: false },
    };
    const onSuccess = vi.fn();
    render(<MockProvider><SignIn authPolicy={WITH_PASSWORD} onSuccess={onSuccess} /></MockProvider>);
    await signInWithPassword('a@example.com', 'correct horse battery');
    expect(calls.find((c) => c.url.endsWith('/api/auth/password/sign-in'))?.body).toEqual({
      identifier: 'a@example.com',
      password: 'correct horse battery',
    });
    expect(assigned).toBe('/');
    expect(onSuccess).toHaveBeenCalled();
  });

  it('틀리면(401) 사람 말로 알리고, 로그인 화면을 새로 고치지 않는다', async () => {
    replies['/api/auth/password/sign-in'] = { status: 401, body: { error: 'invalid_credentials' } };
    render(<MockProvider><SignIn authPolicy={WITH_PASSWORD} /></MockProvider>);
    await signInWithPassword('a@example.com', 'wrong-password');
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('아이디 또는 비밀번호가 맞지 않습니다.'));
    expect(screen.getByRole('alert').getAttribute('data-error-code')).toBe('invalid_credentials');
    expect(assigned).toBe('');
    // 입력한 것은 그대로 남아 다시 시도할 수 있다
    expect((screen.getByLabelText('이메일 주소') as HTMLInputElement).value).toBe('a@example.com');
  });

  it('임시 비밀번호로 들어오면(passwordChangeRequired) 새 비밀번호 화면이 나온다', async () => {
    replies['/api/auth/password/sign-in'] = {
      status: 200,
      body: { status: 'ok', redirectUrl: '/', mfaState: 'complete', passwordChangeRequired: true },
    };
    render(<MockProvider><SignIn authPolicy={WITH_PASSWORD} /></MockProvider>);
    await signInWithPassword('a@example.com', 'TEMPpassw0rd');
    expect(assigned).toBe('');
    expect(screen.getByText('새 비밀번호 정하기')).toBeDefined();
    expect(screen.getByLabelText('새 비밀번호').getAttribute('autocomplete')).toBe('new-password');
  });

  it('2단계 인증이 남았으면 인증 앱 확인을 먼저, 그다음 새 비밀번호', async () => {
    replies['/api/auth/password/sign-in'] = {
      status: 200,
      body: { status: 'ok', redirectUrl: '/', mfaState: 'challenge', passwordChangeRequired: true },
    };
    replies['/api/auth/mfa/totp/verify'] = { status: 200, body: { status: 'ok' } };
    render(<MockProvider><SignIn authPolicy={WITH_PASSWORD} /></MockProvider>);
    await signInWithPassword('a@example.com', 'TEMPpassw0rd');
    expect(screen.getByText('2단계 인증')).toBeDefined();
    expect(screen.queryByText('새 비밀번호 정하기')).toBeNull();

    fireEvent.change(screen.getByLabelText('인증 코드'), { target: { value: '123456' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '확인' }));
    });
    await waitFor(() => expect(screen.getByText('새 비밀번호 정하기')).toBeDefined());
    expect(assigned).toBe('');
  });
});

describe('비밀번호 로그인 — 화면 상태 정리', () => {
  it('코드로 바꾸면 앞의 오류와 넣어 둔 비밀번호를 지운다', async () => {
    replies['/api/auth/password/sign-in'] = { status: 401, body: { error: 'invalid_credentials' } };
    render(<MockProvider><SignIn authPolicy={WITH_PASSWORD} /></MockProvider>);
    await signInWithPassword('a@example.com', 'wrong-password');
    await waitFor(() => expect(screen.getByRole('alert')).toBeDefined());

    fireEvent.click(screen.getByRole('button', { name: '코드로 받기' }));
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '비밀번호로 로그인' }));
    expect((screen.getByLabelText('비밀번호') as HTMLInputElement).value).toBe('');
  });

  // 검토 N1: 코드 쪽 오류를 숨긴 뒤 비밀번호가 틀리면, 그 새 오류는 보여야 한다.
  it('코드 쪽 오류를 숨긴 뒤에 틀린 비밀번호는 다시 알린다', async () => {
    codeHook.error = new actual_IdentityError('BFF request failed (429)', { code: 'rate_limited', status: 429, retryAfter: 30 });
    replies['/api/auth/password/sign-in'] = { status: 401, body: { error: 'invalid_credentials' } };
    try {
      render(<MockProvider><SignIn authPolicy={WITH_PASSWORD} /></MockProvider>);
      expect(screen.getByRole('alert')).toBeDefined();
      await signInWithPassword('a@example.com', 'wrong-password');
      await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('비밀번호가 맞지 않습니다'));
    } finally {
      codeHook.error = null;
    }
  });

  it('「비밀번호를 잊으셨나요?」로 넘어가면 앞의 오류를 숨긴다', async () => {
    replies['/api/auth/password/sign-in'] = { status: 401, body: { error: 'invalid_credentials' } };
    render(<MockProvider><SignIn authPolicy={WITH_PASSWORD} /></MockProvider>);
    await signInWithPassword('a@example.com', 'wrong-password');
    await waitFor(() => expect(screen.getByRole('alert')).toBeDefined());
    fireEvent.click(screen.getByRole('button', { name: '비밀번호를 잊으셨나요?' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('redirectUrl 을 주면 임시 비밀번호 다음에도 그곳으로 간다', async () => {
    replies['/api/auth/password/sign-in'] = {
      status: 200,
      body: { status: 'ok', redirectUrl: '/', mfaState: 'complete', passwordChangeRequired: true },
    };
    replies['/api/auth/profile/password'] = { status: 200, body: { status: 'ok' } };
    render(<MockProvider><SignIn authPolicy={WITH_PASSWORD} redirectUrl="/home" /></MockProvider>);
    await signInWithPassword('a@example.com', 'TEMPpassw0rd');
    fireEvent.change(screen.getByLabelText('새 비밀번호'), { target: { value: 'a-much-better-one' } });
    fireEvent.change(screen.getByLabelText('새 비밀번호 확인'), { target: { value: 'a-much-better-one' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '비밀번호 저장' }));
    });
    expect(assigned).toBe('/home');
  });
});

describe('비밀번호를 잊었을 때', () => {
  it('임시 비밀번호를 요청하면 계정이 있는지 드러내지 않는 안내와 함께 비밀번호 칸으로 돌아온다', async () => {
    replies['/api/auth/password/temporary'] = { status: 200, body: { status: 'ok' } };
    render(<MockProvider><SignIn authPolicy={WITH_PASSWORD} /></MockProvider>);
    fireEvent.click(screen.getByRole('button', { name: '비밀번호로 로그인' }));
    fireEvent.change(screen.getByLabelText('이메일 주소'), { target: { value: 'a@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: '비밀번호를 잊으셨나요?' }));

    expect(screen.getByText('임시 비밀번호 받기')).toBeDefined();
    // 넣어 둔 주소를 그대로 이어 받는다
    expect((screen.getByLabelText('이메일 주소') as HTMLInputElement).value).toBe('a@example.com');
    // 휴대폰을 받지 않는 앱이면 받을 곳을 고르지 않는다(이메일)
    expect(screen.queryByRole('radio')).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /임시 비밀번호 보내기/ }));
    });
    expect(calls.find((c) => c.url.endsWith('/api/auth/password/temporary'))?.body).toEqual({
      identifier: 'a@example.com',
      channel: 'email',
    });
    expect(screen.getByRole('status').textContent).toBe(
      '등록된 계정이라면 임시 비밀번호를 보냈습니다. 30분 안에 그것으로 로그인한 뒤 새 비밀번호를 정해 주세요.',
    );
    expect(screen.getByLabelText('비밀번호')).toBeDefined();
  });

  it('휴대폰 탭에서는 문자로 받는 것이 기본이다', async () => {
    replies['/api/auth/password/temporary'] = { status: 200, body: { status: 'ok' } };
    render(
      <MockProvider>
        <SignIn
          authPolicy={{ ...WITH_PASSWORD, allowedIdentifierKinds: ['email', 'phone'], primaryIdentifierKind: 'phone' }}
        />
      </MockProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: '비밀번호로 로그인' }));
    fireEvent.change(screen.getByLabelText('휴대폰 번호'), { target: { value: '010-1234-5678' } });
    fireEvent.click(screen.getByRole('button', { name: '비밀번호를 잊으셨나요?' }));
    expect((screen.getByRole('radio', { name: '문자' }) as HTMLInputElement).checked).toBe(true);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /임시 비밀번호 보내기/ }));
    });
    expect(calls.find((c) => c.url.endsWith('/api/auth/password/temporary'))?.body).toEqual({
      identifier: '010-1234-5678',
      channel: 'sms',
    });
  });

  it('너무 자주 요청하면 기다릴 시간을 알리고 그 단계에 머문다', async () => {
    replies['/api/auth/password/temporary'] = { status: 429, body: { error: 'rate_limited', retryAfter: 30 } };
    render(<MockProvider><SignIn authPolicy={WITH_PASSWORD} /></MockProvider>);
    fireEvent.click(screen.getByRole('button', { name: '비밀번호로 로그인' }));
    fireEvent.change(screen.getByLabelText('이메일 주소'), { target: { value: 'a@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: '비밀번호를 잊으셨나요?' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /임시 비밀번호 보내기/ }));
    });
    expect(screen.getByRole('alert').textContent).toContain('30초 뒤에');
    expect(screen.getByText('임시 비밀번호 받기')).toBeDefined();
  });
});

describe('새로 고친 뒤에도 잠긴 세션이면', () => {
  it('passwordChangePending 이면 로그인 수단 대신 새 비밀번호 화면을 그린다', () => {
    render(
      <IdentityContext.Provider value={ctx({ authPolicy: WITH_PASSWORD, passwordChangePending: true })}>
        <SignIn />
      </IdentityContext.Provider>,
    );
    expect(screen.getByText('새 비밀번호 정하기')).toBeDefined();
    expect(screen.queryByLabelText('이메일 주소')).toBeNull();
  });

  it('인증 앱 등록을 기다리는 세션이면(mfaPendingKind: enroll) 확인 대신 등록 화면이다', () => {
    replies['/api/auth/mfa/totp/enroll/begin'] = {
      status: 200,
      body: { enrollmentId: 'e1', secret: 'SECRET', otpauthUrl: 'otpauth://totp/x?secret=SECRET' },
    };
    render(
      <IdentityContext.Provider
        value={ctx({ authPolicy: WITH_PASSWORD, mfaPending: true, mfaPendingKind: 'enroll' })}
      >
        <SignIn />
      </IdentityContext.Provider>,
    );
    expect(screen.getByText('2단계 인증 설정')).toBeDefined();
    expect(screen.queryByLabelText('인증 코드')).toBeNull();
  });

  it('이유를 보내지 않는 옛 서버면 확인 화면이다', () => {
    render(
      <IdentityContext.Provider value={ctx({ authPolicy: WITH_PASSWORD, mfaPending: true, mfaPendingKind: null })}>
        <SignIn />
      </IdentityContext.Provider>,
    );
    expect(screen.getByText('2단계 인증')).toBeDefined();
  });

  it('2단계 인증도 남았으면 그것이 먼저다', () => {
    render(
      <IdentityContext.Provider
        value={ctx({ authPolicy: WITH_PASSWORD, passwordChangePending: true, mfaPending: true })}
      >
        <SignIn />
      </IdentityContext.Provider>,
    );
    expect(screen.getByText('2단계 인증')).toBeDefined();
    expect(screen.queryByText('새 비밀번호 정하기')).toBeNull();
  });

  it('새 비밀번호를 저장하면 잠금이 풀리고 앱으로 간다', async () => {
    replies['/api/auth/profile/password'] = { status: 200, body: { status: 'ok' } };
    const onSuccess = vi.fn();
    render(
      <IdentityContext.Provider value={ctx({ authPolicy: WITH_PASSWORD, passwordChangePending: true })}>
        <SignIn onSuccess={onSuccess} />
      </IdentityContext.Provider>,
    );
    fireEvent.change(screen.getByLabelText('새 비밀번호'), { target: { value: 'a-much-better-one' } });
    fireEvent.change(screen.getByLabelText('새 비밀번호 확인'), { target: { value: 'a-much-better-one' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '비밀번호 저장' }));
    });
    const put = calls.find((c) => c.url.endsWith('/api/auth/profile/password'));
    expect(put).toMatchObject({ method: 'PUT', body: { newPassword: 'a-much-better-one' } });
    expect(assigned).toBe('/');
    expect(onSuccess).toHaveBeenCalled();
  });
});
