import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { MockProvider, configureBffClient } from '@wegooli/identity-react';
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
    expect(realLocation.href).not.toContain(TOKEN);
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
    expect(realLocation.hash).toBe(`#enrollment_token=${TOKEN}`);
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
    expect(realLocation.href).not.toContain(TOKEN);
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
