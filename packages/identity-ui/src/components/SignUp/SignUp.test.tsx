import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MockProvider, useEmailOTP } from '@wegooli/identity-react';
import { SignUp } from './SignUp';

// 가입 화면은 「가입」이라고 **직접** 말해야 한다. 서버는 로그인과 가입의 문을 나눠서
// (계정이 없으면 로그인은 account_not_found), 표시가 없으면 가입이 로그인으로 처리된다.
// 예전에는 소비자 앱이 쿠키로 대신 알렸는데, 앱과 통합 인증의 도메인이 다르면
// (예: gw.hailor.ai ↔ api.idp.kr) 쿠키가 넘어가지 않아 Google 가입이 통째로 깨졌다.
vi.mock('@wegooli/identity-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@wegooli/identity-react')>();
  const idle = { isLoading: false, error: null };
  return {
    ...actual,
    useEmailOTP: vi.fn(() => ({ send: vi.fn(), verify: vi.fn(), ...idle })),
    usePhoneOTP: vi.fn(() => ({ send: vi.fn(), verify: vi.fn(), ...idle })),
    useMagicLink: vi.fn(() => ({ send: vi.fn(), sentTo: null, reset: vi.fn(), ...idle })),
  };
});

const POLICY = { allowPasskey: false, allowEmailOtp: true, allowedOauthProviders: ['google'], ssoEnabled: false };

const realLocation = window.location;
let assigned = '';

beforeEach(() => {
  assigned = '';
  // jsdom 은 페이지 이동을 못 한다. href 에 무엇을 넣는지만 받아 둔다
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: {
      ...realLocation,
      origin: 'https://app.example.com',
      get href() { return assigned || 'https://app.example.com/sign-up'; },
      set href(v: string) { assigned = v; },
    },
  });
});
afterEach(() => {
  Object.defineProperty(window, 'location', { configurable: true, value: realLocation });
});

describe('가입 화면은 「가입」이라고 직접 말한다', () => {
  it('이메일 코드 — 훅에 intent: sign-up 을 넘긴다', () => {
    render(<MockProvider><SignUp authPolicy={POLICY} /></MockProvider>);
    expect(vi.mocked(useEmailOTP)).toHaveBeenCalledWith(expect.objectContaining({ intent: 'sign-up' }));
  });

  it('Google — 시작 주소에 intent=sign-up 이 붙는다 (쿠키에 기대지 않는다)', async () => {
    render(<MockProvider><SignUp authPolicy={POLICY} /></MockProvider>);
    fireEvent.click(screen.getByRole('button', { name: /Google/ }));
    // PKCE 값을 만든 뒤에 이동한다 (비동기)
    await waitFor(() => expect(assigned).toMatch(/\/api\/auth\/social\/google\/start\?/));
    expect(new URL(assigned, 'https://x').searchParams.get('intent')).toBe('sign-up');
  });
});

describe('가입 직후 비밀번호 정하기', () => {
  const verify = vi.fn(async () => ({ status: 'ok' as const, redirectUrl: '/welcome' }));

  beforeEach(() => {
    verify.mockClear();
    vi.mocked(useEmailOTP).mockImplementation(() => ({
      send: vi.fn(async () => undefined),
      verify,
      isLoading: false,
      error: null,
    }));
  });

  async function verifyCode() {
    fireEvent.change(screen.getByLabelText('이메일 주소'), { target: { value: 'new@example.com' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /계속/ }));
    });
    fireEvent.change(screen.getByLabelText('일회용 코드'), { target: { value: '123456' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /확인/ }));
    });
  }

  it('비밀번호를 받지 않는 앱은 예전처럼 코드 확인으로 끝난다', async () => {
    render(<MockProvider><SignUp authPolicy={{ ...POLICY, allowedOauthProviders: [] }} /></MockProvider>);
    await verifyCode();
    expect(verify).toHaveBeenCalledWith('new@example.com', '123456');
    expect(screen.queryByText('비밀번호 정하기')).toBeNull();
  });

  it('가입 때 필수면 코드 확인 다음에 비밀번호를 정하게 하고, 건너뛸 수 없다', async () => {
    render(
      <MockProvider>
        <SignUp
          authPolicy={{ ...POLICY, allowedOauthProviders: [], allowPassword: true, passwordRequiredAtSignup: true }}
        />
      </MockProvider>,
    );
    await verifyCode();
    // 이동을 미뤄야 비밀번호 단계를 그릴 수 있다
    expect(verify).toHaveBeenCalledWith('new@example.com', '123456', { redirect: false });
    expect(assigned).toBe('');
    expect(screen.getByText('비밀번호 정하기')).toBeDefined();
    expect(screen.queryByRole('button', { name: '건너뛰기' })).toBeNull();
  });

  it('필수가 아니면 건너뛸 수 있고, 건너뛰면 서버가 준 곳으로 간다', async () => {
    const onSuccess = vi.fn();
    render(
      <MockProvider>
        <SignUp authPolicy={{ ...POLICY, allowedOauthProviders: [], allowPassword: true }} onSuccess={onSuccess} />
      </MockProvider>,
    );
    await verifyCode();
    fireEvent.click(screen.getByRole('button', { name: '건너뛰기' }));
    expect(assigned).toBe('/welcome');
    expect(onSuccess).toHaveBeenCalled();
  });
});

describe('2단계 인증을 요구하는 앱의 가입', () => {
  const urls: string[] = [];

  beforeEach(() => {
    urls.length = 0;
    vi.mocked(useEmailOTP).mockImplementation(() => ({
      send: vi.fn(async () => undefined),
      verify: vi.fn(async () => ({ status: 'ok' as const, redirectUrl: '/welcome', mfaState: 'enroll' as const })),
      isLoading: false,
      error: null,
    }));
    // useMFA 는 진짜를 쓴다 — 서버 답만 바꿔 끼운다
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        urls.push(url);
        const body = url.endsWith('/enroll/begin')
          ? { enrollmentId: 'e1', secret: 'JBSWY3DPEHPK3PXP', otpauthUrl: 'otpauth://totp/App:new?secret=JBSWY3DPEHPK3PXP' }
          : url.endsWith('/enroll/confirm')
            ? { factor: { id: 'f1' } }
            : {};
        return new Response(JSON.stringify(body), { status: 200 });
      }),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('인증 앱 등록을 먼저 하고, 마친 뒤에 비밀번호를 정한다', async () => {
    render(
      <MockProvider>
        <SignUp
          authPolicy={{ ...POLICY, allowedOauthProviders: [], allowPassword: true, passwordRequiredAtSignup: true }}
        />
      </MockProvider>,
    );
    fireEvent.change(screen.getByLabelText('이메일 주소'), { target: { value: 'new@example.com' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /계속/ }));
    });
    fireEvent.change(screen.getByLabelText('일회용 코드'), { target: { value: '123456' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /확인/ }));
    });

    // 등록 화면이 먼저 — 비밀번호 정하기는 2단계를 마치기 전엔 서버가 막는다
    await waitFor(() => expect(screen.getByText('2단계 인증 설정')).toBeDefined());
    expect(screen.queryByText('비밀번호 정하기')).toBeNull();

    fireEvent.click(await screen.findByRole('button', { name: '등록했습니다' }));
    fireEvent.change(screen.getByLabelText('인증 코드'), { target: { value: '654321' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '확인' }));
    });
    await waitFor(() => expect(screen.getByText('비밀번호 정하기')).toBeDefined());
    expect(urls.some((u) => u.endsWith('/api/auth/mfa/totp/enroll/confirm'))).toBe(true);
    expect(assigned).toBe('');
  });
});
