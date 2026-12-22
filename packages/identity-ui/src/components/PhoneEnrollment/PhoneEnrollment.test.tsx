import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { IdentityContext, MockProvider, configureBffClient } from '@wegooli/identity-react';
import type { IdentityContextValue } from '@wegooli/identity-react';
import { PhoneEnrollment } from './PhoneEnrollment';

// 번호 등록 링크(설계안 45번 2단계). usePhoneEnrollment 는 흉내 내지 않고
// 진짜를 쓴다 — 서버 답(fetch)만 바꿔 끼워, 화면 → 훅 → 요청이 이어지는지 본다.

type Call = { url: string; body: Record<string, unknown> | undefined };
let calls: Call[] = [];
let replies: Record<string, { status: number; body: unknown }> = {};

const realLocation = window.location;
let assigned = '';
const TOKEN = 'tok-SECRET-abc';

function setUrl(path: string): void {
  window.history.replaceState(null, '', path);
}

beforeEach(() => {
  calls = [];
  replies = {
    '/phone-enrollment/inspect': {
      status: 200,
      body: { valid: true, expiresAt: '2026-12-23T00:00:00Z', maskedEmail: 'k***@example.com' },
    },
    '/phone-enrollment/send': { status: 200, body: { status: 'ok' } },
    '/phone-enrollment/verify': {
      status: 200,
      body: { status: 'ok', redirectUrl: '/', mfaState: 'complete', access_token: 'at' },
    },
  };
  assigned = '';
  window.localStorage.clear();
  window.sessionStorage.clear();
  configureBffClient('https://bff.example.com', 'pk_test', '/sign-in');
  setUrl(`/enroll?from=admin#enrollment_token=${TOKEN}`);
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, body: init.body ? JSON.parse(init.body as string) : undefined });
      const r = Object.entries(replies).find(([path]) => url.endsWith(path))?.[1] ?? { status: 200, body: {} };
      return new Response(JSON.stringify(r.body), { status: r.status });
    }),
  );
  // 읽기는 진짜 주소(jsdom)를 따르고, 이동만 가로챈다 — replaceState 가 실제로 주소를 바꾸는지 보려고.
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: {
      get search() {
        return realLocation.search;
      },
      get hash() {
        return realLocation.hash;
      },
      get pathname() {
        return realLocation.pathname;
      },
      get origin() {
        return realLocation.origin;
      },
      get href() {
        return assigned || realLocation.href;
      },
      set href(v: string) {
        assigned = v;
      },
    },
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Object.defineProperty(window, 'location', { configurable: true, value: realLocation });
  setUrl('/');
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

const stored = () => window.sessionStorage.getItem('wg_enroll_token');
const marker = () => window.sessionStorage.getItem('wg_enroll_done');

function renderIt(ui: React.ReactElement = <PhoneEnrollment />) {
  return render(<MockProvider>{ui}</MockProvider>);
}

async function enterPhone(phone = '010-1234-5678') {
  await screen.findByText(/계정에 휴대폰 번호를 등록합니다/);
  fireEvent.change(screen.getByLabelText('휴대폰 번호'), { target: { value: phone } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /확인 코드 받기/ }));
  });
}

async function enterCode(code = '123456') {
  fireEvent.change(screen.getByLabelText('일회용 코드'), { target: { value: code } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /번호 등록/ }));
  });
}

describe('번호 등록 링크 — 링크 확인', () => {
  it('쓸 수 없는 링크면 안내를 보이고 번호 칸이 없다', async () => {
    replies['/phone-enrollment/inspect'] = { status: 404, body: { error: 'enrollment_invalid' } };
    renderIt();
    expect(
      await screen.findByText('링크가 만료됐거나 이미 쓰였습니다. 관리자에게 새 링크를 요청해 주세요.'),
    ).toBeDefined();
    expect(screen.queryByLabelText('휴대폰 번호')).toBeNull();
    expect(document.body.textContent).not.toContain(TOKEN);
    // 흐름이 끝났으니 보관함에도 남기지 않는다.
    expect(stored()).toBeNull();
  });

  it('주소에 토큰이 없으면 서버에 묻지 않고 같은 안내를 보인다', () => {
    setUrl('/enroll');
    renderIt();
    expect(screen.getByText(/링크가 만료됐거나 이미 쓰였습니다/)).toBeDefined();
    expect(calls).toHaveLength(0);
  });

  it('가린 이메일을 알려 주고, 없으면 일반 문장을 쓴다', async () => {
    const { unmount } = renderIt();
    expect(await screen.findByText('k***@example.com')).toBeDefined();
    expect(screen.getByPlaceholderText('010-1234-5678')).toBeDefined();
    unmount();

    replies['/phone-enrollment/inspect'] = { status: 200, body: { valid: true, expiresAt: 'x' } };
    renderIt();
    expect(await screen.findByText('관리자가 보낸 링크로 계정에 휴대폰 번호를 등록합니다.')).toBeDefined();
  });

  it('# 뒤 토큰이 먼저고, 없으면 ? 뒤 토큰을 읽는다', async () => {
    setUrl('/enroll?enrollment_token=from-query#enrollment_token=from-hash');
    const { unmount } = renderIt();
    await screen.findByText('k***@example.com');
    expect(calls[0].body).toEqual({ token: 'from-hash' });
    unmount();

    calls = [];
    setUrl('/enroll?enrollment_token=from-query');
    renderIt();
    await screen.findByText('k***@example.com');
    expect(calls[0].body).toEqual({ token: 'from-query' });
  });
});

describe('번호 등록 링크 — 등록', () => {
  it('확인 → 문자 → 코드 → 이동, 주소에서 토큰이 지워진다', async () => {
    renderIt();
    // 읽자마자 주소에서 지우고, 새로 고침에 대비해 이 탭의 보관함에만 둔다.
    expect(realLocation.href).not.toContain(TOKEN);
    expect(realLocation.search).toBe('?from=admin');
    expect(stored()).toBe(TOKEN);
    await enterPhone();
    expect(calls[1]).toMatchObject({
      url: 'https://bff.example.com/api/auth/phone-enrollment/send',
      body: { token: TOKEN, phone: '010-1234-5678' },
    });
    expect(document.body.textContent).toContain('번호로 보낸 여섯 자리 코드를 넣어 주세요');

    await enterCode();
    expect(calls[2]).toMatchObject({
      url: 'https://bff.example.com/api/auth/phone-enrollment/verify',
      body: { token: TOKEN, phone: '010-1234-5678', code: '123456' },
    });
    expect(assigned).toBe('/');
    expect(realLocation.hash).toBe('');
    expect(realLocation.search).toBe('?from=admin');
    expect(stored()).toBeNull();
    expect(marker()).toBeNull();
  });

  it('? 뒤에 실린 토큰도 지우고, # 뒤 다른 값은 남긴다', async () => {
    setUrl(`/enroll?enrollment_token=${TOKEN}&from=admin#tab=phone`);
    renderIt();
    await enterPhone();
    await enterCode();
    expect(realLocation.search).toBe('?from=admin');
    expect(realLocation.hash).toBe('#tab=phone');
  });

  it('redirectUrl 을 주면 그리로, onSuccess 만 주면 이동하지 않고 마침 안내를 보인다', async () => {
    const onSuccess = vi.fn();
    const { unmount } = renderIt(<PhoneEnrollment redirectUrl="/welcome" />);
    await enterPhone();
    await enterCode();
    expect(assigned).toBe('/welcome');
    unmount();

    assigned = '';
    setUrl(`/enroll#enrollment_token=${TOKEN}`);
    renderIt(<PhoneEnrollment onSuccess={onSuccess} />);
    await enterPhone();
    await enterCode();
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(assigned).toBe('');
    expect(screen.getByRole('status').textContent).toContain('휴대폰 번호를 등록했습니다');
  });

  it('남의 번호면 그 사실을 알리고 번호 칸에 머문다', async () => {
    replies['/phone-enrollment/send'] = { status: 409, body: { error: 'phone_in_use' } };
    renderIt();
    await enterPhone();
    expect(screen.getByRole('alert').textContent).toBe(
      '이 번호는 다른 계정에 등록돼 있습니다. 관리자에게 문의해 주세요.',
    );
    expect(screen.getByLabelText('휴대폰 번호')).toBeDefined();
  });

  it('틀린 코드는 화면에 머물고 토큰을 지우지 않는다', async () => {
    replies['/phone-enrollment/verify'] = { status: 401, body: { error: 'enrollment_failed' } };
    renderIt();
    await enterPhone();
    await enterCode('000000');
    expect(screen.getByRole('alert').textContent).toContain('코드가 맞지 않거나 시간이 지났습니다');
    expect(screen.getByRole('alert').textContent).not.toContain(TOKEN);
    expect(assigned).toBe('');
    // 다시 시도할 수 있게 보관함의 토큰은 남는다. 주소에는 처음부터 없다.
    expect(stored()).toBe(TOKEN);
    expect(realLocation.href).not.toContain(TOKEN);
  });

  it('보내는 사이 링크가 끝났으면 안내 화면으로 간다', async () => {
    replies['/phone-enrollment/send'] = { status: 404, body: { error: 'enrollment_invalid' } };
    renderIt();
    await enterPhone();
    expect(screen.getByText(/링크가 만료됐거나 이미 쓰였습니다/)).toBeDefined();
    expect(screen.queryByLabelText('휴대폰 번호')).toBeNull();
  });
});

describe('번호 등록 링크 — 코드 다시 받기', () => {
  it('보낸 뒤 60초 동안 잠기고, 지나면 다시 보낸다', async () => {
    // 1초 시계와 지금 시각만 흉내 낸다. setTimeout 은 진짜라 findBy · waitFor 가 그대로 돈다.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    renderIt();
    await enterPhone();
    const sends = () => calls.filter((c) => c.url.endsWith('/send')).length;
    expect(sends()).toBe(1);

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
    await waitFor(() => expect(sends()).toBe(2));
    expect(screen.getByRole('button', { name: /초 뒤에 다시 받을 수 있습니다/ })).toBeDefined();
  });
});

describe('번호 등록 링크 — 2단계 인증', () => {
  it('인증 앱 등록이 남았으면 등록 화면을 그리고, 이동은 그 뒤로 미룬다 (토큰은 이미 지웠다)', async () => {
    replies['/phone-enrollment/verify'] = {
      status: 200,
      body: { status: 'ok', redirectUrl: '/', mfaState: 'enroll', access_token: 'at' },
    };
    replies['/api/auth/mfa/totp/enroll/begin'] = {
      status: 200,
      body: { enrollmentId: 'e1', secret: 'SECRET', otpauthUrl: 'otpauth://totp/x?secret=SECRET' },
    };
    renderIt();
    await enterPhone();
    await enterCode();
    expect(await screen.findByText('2단계 인증 설정')).toBeDefined();
    expect(assigned).toBe('');
    expect(stored()).toBeNull();
    expect(marker()).toBe('mfa');
  });

  it('인증 앱 확인이 남았으면 확인 화면이다', async () => {
    replies['/phone-enrollment/verify'] = {
      status: 200,
      body: { status: 'ok', redirectUrl: '/', mfaState: 'challenge' },
    };
    renderIt();
    await enterPhone();
    await enterCode();
    expect(await screen.findByText('2단계 인증')).toBeDefined();
    expect(assigned).toBe('');
  });
});

describe('번호 등록 링크 — 리뷰 반영', () => {
  it('60초 안에 번호 칸으로 돌아와 다른 번호를 넣으면 보내기 버튼이 풀린다', async () => {
    renderIt();
    await enterPhone('010-1111-2222');
    fireEvent.click(screen.getByRole('button', { name: '휴대폰 번호 다시 넣기' }));
    const sendButton = () => screen.getByRole('button', { name: /초 뒤에 다시 받을 수 있습니다|확인 코드 받기/ });
    expect((sendButton() as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('휴대폰 번호'), { target: { value: '010-3333-4444' } });
    expect(sendButton().textContent).toContain('확인 코드 받기');
    expect((sendButton() as HTMLButtonElement).disabled).toBe(false);
  });

  it('첫 보내기가 429 면 기다린 뒤 버튼이 다시 풀린다 (번호 칸에서도 시계가 돈다)', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    replies['/phone-enrollment/send'] = { status: 429, body: { error: 'rate_limited', retryAfter: 5 } };
    renderIt();
    await enterPhone();
    expect((screen.getByRole('button', { name: /초 뒤에 다시 받을 수 있습니다/ }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    await act(async () => {
      vi.advanceTimersByTime(6_000);
    });
    expect((screen.getByRole('button', { name: /확인 코드 받기/ }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('진행 중에 새로 고치면 보관함의 토큰으로 이어 간다', async () => {
    window.sessionStorage.setItem('wg_enroll_token', 'kept-token');
    setUrl('/enroll');
    renderIt();
    await screen.findByText('k***@example.com');
    expect(calls[0].body).toEqual({ token: 'kept-token' });
  });

  it('2단계 인증 중에 새로 고치면 「링크 만료」가 아니라 그 단계를 그린다', async () => {
    window.sessionStorage.setItem('wg_enroll_done', 'mfa');
    setUrl('/enroll');
    replies['/api/auth/mfa/totp/enroll/begin'] = {
      status: 200,
      body: { enrollmentId: 'e1', secret: 'SECRET', otpauthUrl: 'otpauth://totp/x?secret=SECRET' },
    };
    render(
      <IdentityContext.Provider value={ctx({ mfaPending: true, mfaPendingKind: 'enroll' })}>
        <PhoneEnrollment />
      </IdentityContext.Provider>,
    );
    expect(await screen.findByText('2단계 인증 설정')).toBeDefined();
    expect(screen.queryByText(/링크가 만료됐거나/)).toBeNull();
    expect(calls.some((c) => c.url.includes('phone-enrollment'))).toBe(false);
  });

  it('표시는 있는데 세션이 없으면 「등록됐습니다. 로그인해 주세요」, 표시는 지운다', async () => {
    window.sessionStorage.setItem('wg_enroll_done', 'mfa');
    setUrl('/enroll');
    render(
      <IdentityContext.Provider value={ctx({ mfaPending: false })}>
        <PhoneEnrollment />
      </IdentityContext.Provider>,
    );
    expect(await screen.findByText('휴대폰 번호가 등록됐습니다. 로그인해 주세요.')).toBeDefined();
    expect(marker()).toBeNull();
  });

  it('확인 뒤 서버가 2단계 인증 여부를 모르면(mfa_unavailable) 등록됐다고 알린다', async () => {
    replies['/phone-enrollment/verify'] = { status: 500, body: { error: 'mfa_unavailable' } };
    renderIt();
    await enterPhone();
    await enterCode();
    expect(screen.getByRole('status').textContent).toBe('휴대폰 번호가 등록됐습니다. 로그인해 주세요.');
    expect(stored()).toBeNull();
    expect(assigned).toBe('');
  });

  it('링크 확인이 다른 이유로 실패하면 「다시 시도」로 다시 묻는다', async () => {
    replies['/phone-enrollment/inspect'] = { status: 503, body: { error: 'policy_unavailable' } };
    renderIt();
    const retry = await screen.findByRole('button', { name: '다시 시도' });
    expect(stored()).toBeNull();
    replies['/phone-enrollment/inspect'] = { status: 200, body: { valid: true, expiresAt: 'x' } };
    await act(async () => {
      fireEvent.click(retry);
    });
    expect(await screen.findByLabelText('휴대폰 번호')).toBeDefined();
    expect(calls.filter((c) => c.url.endsWith('/inspect')).map((c) => c.body)).toEqual([
      { token: TOKEN },
      { token: TOKEN },
    ]);
  });

  it('빈 문자열 token prop 이면 주소의 토큰을 쓴다', async () => {
    renderIt(<PhoneEnrollment token="" />);
    await screen.findByText('k***@example.com');
    expect(calls[0].body).toEqual({ token: TOKEN });
  });

  it('토큰 짝만 빼고 나머지 주소 글자는 그대로 둔다', () => {
    setUrl(`/enroll?a=x+y&enrollment_token=${TOKEN}#flag&enrollment_token=${TOKEN}`);
    renderIt();
    expect(realLocation.search).toBe('?a=x+y');
    expect(realLocation.hash).toBe('#flag');
  });

  it('이 화면의 문자 오류는 「이메일로 로그인」을 권하지 않는다', async () => {
    replies['/phone-enrollment/send'] = { status: 503, body: { error: 'sms_unavailable' } };
    renderIt();
    await enterPhone();
    expect(screen.getByRole('alert').textContent).toBe(
      '지금은 문자를 보낼 수 없습니다. 잠시 뒤 다시 시도하거나 관리자에게 문의해 주세요.',
    );
  });

  it('코드가 여섯 자리 숫자가 될 때까지 등록 버튼이 잠긴다', async () => {
    renderIt();
    await enterPhone();
    const submit = () => screen.getByRole('button', { name: /번호 등록/ }) as HTMLButtonElement;
    fireEvent.change(screen.getByLabelText('일회용 코드'), { target: { value: '12345' } });
    expect(submit().disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('일회용 코드'), { target: { value: '12345a' } });
    expect(submit().disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('일회용 코드'), { target: { value: '123456' } });
    expect(submit().disabled).toBe(false);
  });
});
