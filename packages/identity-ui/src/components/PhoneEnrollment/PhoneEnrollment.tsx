import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePhoneEnrollment, IdentityContext } from '@wegooli/identity-react';
import { Button } from '../../primitives/Button';
import { Input } from '../../primitives/Input';
import { Card } from '../../primitives/Card';
import { ErrorBanner } from '../../primitives/ErrorBanner';
import { ArrowRightIcon } from '../../primitives/icons';
import { MfaStep } from '../SignIn/MfaStep';
import { useAuthLabels, errorCode } from '../../i18n';
import type { AuthLabels, LocalizableProps } from '../../i18n/types';

/** 관리자가 준 링크에 토큰이 실려 오는 자리. */
const TOKEN_PARAM = 'enrollment_token';

/**
 * 탭 하나에만 남는 보관함(sessionStorage) 열쇠. 주소에서 토큰을 바로 지우므로
 * 진행 중에 새로 고쳐도 이어 가려면 어딘가 둬야 한다. 흐름이 끝나면 지운다.
 */
const STORED_TOKEN_KEY = 'wg_enroll_token';
/** 번호는 등록됐고 2단계 인증이 남았다는 표시. 새로 고쳐도 「링크 만료」가 아니라 그 단계를 그린다. */
const DONE_MARKER_KEY = 'wg_enroll_done';

export interface PhoneEnrollmentProps extends LocalizableProps {
  /**
   * 링크의 토큰. 비어 있으면 지금 주소의 `#enrollment_token=` 을, 없으면
   * `?enrollment_token=` 을 읽는다. 주소에서 읽으면 곧바로 주소에서 지운다.
   * 해시 라우터를 쓰는 앱은 토큰을 직접 꺼내 여기로 넘긴다.
   */
  token?: string;
  /** 등록을 마친 뒤(2단계 인증까지) 불린다. */
  onSuccess?: () => void;
  /**
   * 등록을 마친 뒤 이동할 주소. 주지 않으면 `onSuccess` 가 없을 때만 서버가 준
   * 주소로 간다. `onSuccess` 만 주면 이동하지 않는다.
   */
  redirectUrl?: string;
  /** 카드 없이 내용만 그린다. 기본 false. */
  bare?: boolean;
}

type Step = 'checking' | 'invalid' | 'blocked' | 'phone' | 'code' | 'mfa' | 'resumed' | 'registered' | 'done';

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * 주소에서 토큰을 읽는다. 링크는 토큰을 `#` 뒤에 싣는다 — `#` 뒤는 서버로
 * 가지 않으므로 앱 서버 로그 · 프록시 · Referer 에 남지 않는다. 예전
 * 모양(`?enrollment_token=`)도 받는다.
 */
function tokenFromLocation(): string {
  if (typeof window === 'undefined') return '';
  const fromHash = new URLSearchParams(window.location.hash.replace(/^#/, '')).get(TOKEN_PARAM);
  if (fromHash) return fromHash;
  return new URLSearchParams(window.location.search).get(TOKEN_PARAM) ?? '';
}

/** `a=1&enrollment_token=…&b=2` 에서 토큰 짝만 뺀다. 나머지 글자는 손대지 않는다. */
function withoutTokenPair(part: string): string {
  return part
    .split('&')
    .filter((p) => p !== TOKEN_PARAM && !p.startsWith(`${TOKEN_PARAM}=`))
    .join('&');
}

/** 토큰이 주소창 · 방문 기록에 남지 않게 지운다(`#` 뒤와 `?` 뒤 둘 다). */
function stripTokenFromLocation(): void {
  if (typeof window === 'undefined') return;
  const { pathname, search, hash } = window.location;
  const query = withoutTokenPair(search.replace(/^\?/, ''));
  const fragment = withoutTokenPair(hash.replace(/^#/, ''));
  const next = pathname + (query ? `?${query}` : '') + (fragment ? `#${fragment}` : '');
  if (next === pathname + search + hash) return;
  window.history.replaceState(window.history.state, '', next);
}

/**
 * 처음 그릴 때 한 번 정한다. prop 이 먼저, 그다음 주소(읽자마자 지우고 보관함에
 * 옮긴다), 그다음 보관함(진행 중에 새로 고친 경우).
 */
function resolveToken(tokenProp?: string): string {
  if (tokenProp) return tokenProp;
  const fromUrl = tokenFromLocation();
  const store = storage();
  if (fromUrl) {
    store?.setItem(STORED_TOKEN_KEY, fromUrl);
    // 새 링크다. 지난번 링크의 「등록됨」 표시는 이제 상관없다.
    store?.removeItem(DONE_MARKER_KEY);
    stripTokenFromLocation();
    return fromUrl;
  }
  return store?.getItem(STORED_TOKEN_KEY) ?? '';
}

function forgetToken(): void {
  storage()?.removeItem(STORED_TOKEN_KEY);
}

/**
 * 번호 등록 링크 화면. 관리자가 만든 한 번짜리 링크
 * (`<이 화면 주소>#enrollment_token=…`)를 연 사람이 자기 휴대폰 번호를 넣고
 * 문자 코드로 확인한다. 확인되면 번호가 계정에 등록되고 로그인된다.
 *
 * 토큰은 로그 · 오류 문장 어디에도 쓰지 않는다.
 */
export function PhoneEnrollment({
  token: tokenProp,
  onSuccess,
  redirectUrl,
  bare = false,
  locale,
  labels: labelOverrides,
}: PhoneEnrollmentProps): React.ReactElement {
  const ctx = useContext(IdentityContext);
  const base = useAuthLabels(locale, labelOverrides, ctx?.authPolicy);
  // 이 화면에서는 「이메일로 로그인하라」는 안내가 맞지 않는 오류 문장을 바꿔 낀다.
  const L: AuthLabels = useMemo(
    () => ({
      ...base,
      errors: {
        ...base.errors,
        byCode: {
          ...base.errors.byCode,
          sms_unavailable: base.phoneEnrollment.smsUnavailable,
          method_disabled: base.phoneEnrollment.methodDisabled,
        },
      },
    }),
    [base],
  );
  const invalidLink = L.errors.byCode.enrollment_invalid ?? L.errors.fallback;

  // 토큰은 화면이 붙은 **뒤에** 읽는다. 처음 그림에서 주소를 읽으면, 서버에서
  // 먼저 그리는 앱(Next.js 등)은 서버 쪽에 주소(#…)가 없어 서버와 브라우저의
  // 첫 그림이 달라지고(hydration 불일치) 화면이 오류로 떨어진다 — 개발계에서
  // 실제로 눌러 보다 찾았다. 그래서 첫 그림은 언제나 「확인 중」이다.
  const [token, setToken] = useState('');
  const { inspect, send, verify, isLoading, error } = usePhoneEnrollment(token);

  const [step, setStep] = useState<Step>('checking');
  useEffect(() => {
    const t = resolveToken(tokenProp);
    if (t) {
      setToken(t);
      return;
    }
    setStep(storage()?.getItem(DONE_MARKER_KEY) ? 'resumed' : 'invalid');
    // 처음 한 번만. 이후 prop 이 바뀌어도 진행 중인 흐름을 바꾸지 않는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [maskedEmail, setMaskedEmail] = useState<string | null>(null);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [mfaKind, setMfaKind] = useState<'challenge' | 'enroll'>('challenge');
  const [serverRedirect, setServerRedirect] = useState('/');

  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const check = useCallback(async () => {
    setStep('checking');
    try {
      const res = await inspect();
      if (!live.current) return;
      setMaskedEmail(res.maskedEmail || null);
      setStep('phone');
    } catch (err) {
      if (!live.current) return;
      // 어느 쪽이든 흐름은 여기서 멈춘다. 다시 시도는 메모리의 토큰으로 한다.
      forgetToken();
      setStep(errorCode(err) === 'enrollment_invalid' ? 'invalid' : 'blocked');
    }
  }, [inspect]);

  useEffect(() => {
    if (token) void check();
  }, [token, check]);

  // 새로 고친 뒤: 번호는 등록됐다. 2단계 인증이 남았으면 그 화면, 아니면 로그인하라는 안내.
  const resumedMfa = step === 'resumed' && Boolean(ctx?.isLoaded) && Boolean(ctx?.mfaPending);
  const resumedDone = step === 'resumed' && (!ctx || (ctx.isLoaded && !ctx.mfaPending));
  useEffect(() => {
    if (resumedDone) {
      storage()?.removeItem(DONE_MARKER_KEY);
      setStep('registered');
    }
  }, [resumedDone]);

  // 문자 코드는 같은 번호에 1분에 한 번만 나간다(서버 제한). 기다리는 동안이면
  // 어느 단계에서든 시계가 돈다 — 번호 칸으로 돌아가도 버튼이 풀린다.
  const [resendReadyAt, setResendReadyAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const waiting = resendReadyAt > now;
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [waiting]);
  const resendWait = Math.max(0, Math.ceil((resendReadyAt - now) / 1000));

  // 링크가 그새 끝났으면(만료 · 회수) 어느 단계에서든 안내 화면으로 간다.
  function failed(err: unknown): void {
    if (errorCode(err) === 'enrollment_invalid') {
      forgetToken();
      setStep('invalid');
    }
  }

  async function sendCode(): Promise<boolean> {
    try {
      await send(phone);
      setResendReadyAt(Date.now() + 60_000);
      return true;
    } catch (err) {
      const wait = (err as { retryAfter?: number }).retryAfter;
      if (typeof wait === 'number') setResendReadyAt(Date.now() + wait * 1000);
      failed(err);
      return false;
    } finally {
      setNow(Date.now());
    }
  }

  async function handlePhoneSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (await sendCode()) {
      setCode('');
      setStep('code');
    }
  }

  function finish(dest: string): void {
    storage()?.removeItem(DONE_MARKER_KEY);
    onSuccess?.();
    const target = redirectUrl ?? (onSuccess ? undefined : dest || '/');
    if (typeof window === 'undefined') return;
    if (target) {
      window.location.href = target;
      return;
    }
    // 이동하지 않으면 IdentityProvider 가 새 세션을 읽도록 알린다(창이 다시 보일 때 /me 를 묻는다).
    window.dispatchEvent(new Event('focus'));
    setStep('done');
  }

  async function handleCodeSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    let res;
    try {
      res = await verify(phone, code, { redirect: false });
    } catch (err) {
      if (errorCode(err) === 'mfa_unavailable') {
        // 번호는 등록됐지만 서버가 2단계 인증 여부를 몰라 세션을 닫았다. 다시 로그인하면 된다.
        forgetToken();
        setStep('registered');
        return;
      }
      failed(err);
      return;
    }
    // 링크는 이걸로 끝났다.
    forgetToken();
    setCode('');
    if (res.mfaState === 'challenge' || res.mfaState === 'enroll') {
      storage()?.setItem(DONE_MARKER_KEY, 'mfa');
      setServerRedirect(res.redirectUrl || '/');
      setMfaKind(res.mfaState);
      setStep('mfa');
      return;
    }
    finish(res.redirectUrl || '/');
  }

  let body: React.ReactElement;
  if (step === 'mfa') {
    body = <MfaStep kind={mfaKind} onSuccess={() => finish(serverRedirect)} locale={locale} labels={labelOverrides} />;
  } else if (resumedMfa) {
    body = (
      <MfaStep
        kind={ctx?.mfaPendingKind ?? 'challenge'}
        onSuccess={() => finish('/')}
        locale={locale}
        labels={labelOverrides}
      />
    );
  } else {
    body = (
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-neutral-900">{L.phoneEnrollment.title}</h2>

        {(step === 'checking' || step === 'resumed') && (
          <p className="text-sm text-neutral-600" aria-live="polite">
            {L.phoneEnrollment.checking}
          </p>
        )}

        {step === 'invalid' && (
          <div
            role="alert"
            data-error-code="enrollment_invalid"
            className="p-3 bg-red-50 text-red-700 rounded-md text-sm border border-red-100"
          >
            {invalidLink}
          </div>
        )}

        {step === 'blocked' && (
          <>
            <ErrorBanner error={error} labels={L} />
            <Button type="button" variant="outline" loading={isLoading} onClick={() => void check()} className="w-full">
              {L.phoneEnrollment.retry}
            </Button>
          </>
        )}

        {step === 'registered' && (
          <p className="text-sm text-neutral-700" role="status">
            {L.phoneEnrollment.registered}
          </p>
        )}

        {step === 'done' && (
          <p className="text-sm text-neutral-700" role="status">
            {L.phoneEnrollment.done}
          </p>
        )}

        {step === 'phone' && (
          <form onSubmit={(e) => void handlePhoneSubmit(e)} className="space-y-4" noValidate>
            <p className="text-sm text-neutral-600">
              {L.phoneEnrollment.intro(
                maskedEmail ? <strong className="text-neutral-900">{maskedEmail}</strong> : null,
              )}
            </p>
            <ErrorBanner error={error} labels={L} />
            <Input
              label={L.common.phoneLabel}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                // 서버의 1분 제한은 번호마다 따로다. 다른 번호면 기다릴 까닭이 없다.
                setResendReadyAt(0);
              }}
              placeholder={L.common.phonePlaceholder}
            />
            <Button
              type="submit"
              loading={isLoading}
              disabled={!phone || resendWait > 0}
              className="w-full"
              iconRight={<ArrowRightIcon />}
            >
              {resendWait > 0 ? L.common.resendIn(resendWait) : L.phoneEnrollment.sendCode}
            </Button>
          </form>
        )}

        {step === 'code' && (
          <form onSubmit={(e) => void handleCodeSubmit(e)} className="space-y-4" noValidate>
            <p className="text-sm text-neutral-600">
              {L.phoneEnrollment.codeSent(<strong className="text-neutral-900">{phone}</strong>)}
            </p>
            <ErrorBanner error={error} labels={L} />
            <Input
              label={L.common.otpLabel}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.trim())}
              placeholder={L.common.otpPlaceholder}
            />
            <Button
              type="submit"
              loading={isLoading}
              disabled={!/^\d{6}$/.test(code)}
              className="w-full"
              iconRight={<ArrowRightIcon />}
            >
              {L.phoneEnrollment.submit}
            </Button>
            <button
              type="button"
              onClick={() => void sendCode()}
              disabled={resendWait > 0 || isLoading}
              aria-live="polite"
              className="w-full text-sm text-neutral-600 hover:text-neutral-900 disabled:text-neutral-400 disabled:cursor-not-allowed"
            >
              {resendWait > 0 ? L.common.resendIn(resendWait) : L.common.resendCode}
            </button>
            <button
              type="button"
              onClick={() => setStep('phone')}
              className="w-full text-sm text-neutral-500 hover:text-neutral-700"
            >
              {L.common.restartPhone}
            </button>
          </form>
        )}
      </div>
    );
  }

  if (bare) return body;

  return (
    <div className="min-h-[100vh] w-full bg-neutral-50 font-sans flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <Card>{body}</Card>
      </div>
    </div>
  );
}
